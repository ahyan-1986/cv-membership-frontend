import { createContext, useContext, useState, useEffect, useMemo, useCallback, type ReactNode } from 'react';
import { projectsApi } from '@/api/projects';
import { membersApi } from '@/api/members';
import { api, tokenStorage } from '@/api/client';
import { useAuth } from './AuthContext';
import { getMembershipExpiry, getMembershipRaw, isProjectInJwt } from '@/utils/jwt';
import type { AppProject } from '@/types';

interface ProjectContextType {
  projects: AppProject[];
  activeProject: AppProject | null;
  setActiveProject: (project: AppProject) => Promise<void>;
  isLoading: boolean;
  refetch: () => void;
  /**
   * The calling user's member role within the active project.
   * Values: "project_admin" | "admin" | "moderator" | "user" | null (while loading / no project)
   */
  activeMemberRole: string | null;
  /** Active project's project_member.id for the current user. */
  activeProjectMemberId: string | null;
  /**
   * Membership expiry for the active project, read from local JWT (no API call).
   * null  → project does not require membership fees
   * Date  → expiry timestamp (may be in the past = expired)
   */
  activeMembershipExpiry: Date | null;
  /** True when membership is enabled AND the expiry has passed. */
  isMembershipExpired: boolean;
  /**
   * Force the active project's membershipEnabled to false in local state.
   * Call this when an API response confirms membership has been disabled remotely,
   * to break the isMembershipExpired → redirect loop.
   */
  disableMembershipLocally: () => void;
  /**
   * Signal that the JWT has just been refreshed so membership expiry memos recompute.
   * Call this after any successful membership renewal or PayPal capture.
   */
  bumpJwtVersion: () => void;
  /** True if the user's membership for the active project is currently inactive (e.g. status: disabled). */
  isMemberInactive: boolean;
}

const ProjectContext = createContext<ProjectContextType | null>(null);

export function ProjectProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuth();
  const [projects, setProjects] = useState<AppProject[]>([]);
  const [activeProject, setActiveProjectState] = useState<AppProject | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [activeMemberRole, setActiveMemberRole] = useState<string | null>(null);
  const [activeProjectMemberId, setActiveProjectMemberId] = useState<string | null>(null);
  const [isMemberInactive, setIsMemberInactive] = useState(false);
  // Bumped after a JWT refresh so membership expiry memos recompute
  const [jwtVersion, setJwtVersion] = useState(0);
  const bumpJwtVersion = useCallback(() => setJwtVersion((v) => v + 1), []);

  // Derive membership expiry from the JWT (zero API calls)
  const activeMembershipExpiry = useMemo<Date | null>(() => {
    if (!activeProject) return null;
    const token = tokenStorage.getToken();
    if (!token) return null;
    return getMembershipExpiry(token, activeProject.id);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeProject, jwtVersion]);

  const isMembershipExpired = useMemo<boolean>(() => {
    if (!activeProject?.membershipEnabled) return false;
    const token = tokenStorage.getToken();
    if (!token) return false;
    const raw = getMembershipRaw(token, activeProject.id);
    if (raw === null) return false; // not in JWT — fail-open (setActiveProject handles refresh)
    if (raw === '') return true;    // legacy blank on membership-enabled project = expired
    return new Date() > new Date(raw);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeProject, jwtVersion]);

  const fetchProjects = () => {
    if (!isAuthenticated) return;
    setIsLoading(true);
    setIsMemberInactive(false);
    projectsApi.listOwn()
      .then((res) => {
        const list = res.data?.data ?? [];
        setProjects(list);

        // Set active project
        if (list.length > 0) {
        // Priority: last-active (current session) > explicit default (fresh login) > first in list
        const defaultId = tokenStorage.getDefaultProjectId();
        const savedId = tokenStorage.getProjectId();
        const initial =
          list.find((p: AppProject) => p.id === savedId) ??
          list.find((p: AppProject) => p.id === defaultId) ??
          list[0];
          setActiveProjectState(initial);
          tokenStorage.setProjectId(initial.id);
          // Fetch member role for the initial project
          membersApi.getMyRole()
            .then((res) => {
              const role = res.data?.data?.memberRole ?? null;
              const memberId = res.data?.data?.projectMemberId ?? null;
              setActiveMemberRole(role);
              setActiveProjectMemberId(memberId);
              setIsMemberInactive(false);
            })
            .catch((err: any) => {
              setActiveMemberRole(null);
              setActiveProjectMemberId(null);
              const status = err?.response?.status;
              const msg = String(err?.response?.data?.error || err?.response?.data?.message || '');
              if (status === 403 || status === 401 || msg.toLowerCase().includes('inactive')) {
                setIsMemberInactive(true);
              }
            });
        }
      })
      .catch(() => setProjects([]))
      .finally(() => setIsLoading(false));
  };

  useEffect(() => {
    fetchProjects();
  }, [isAuthenticated]);

  const setActiveProject = async (project: AppProject) => {
    setActiveProjectState(project);
    tokenStorage.setProjectId(project.id);

    // If this project isn't in the current JWT memberships map (user was just invited
    // while already logged in), proactively refresh the token so the new membership
    // expiry is embedded immediately — closes the fail-open window.
    const currentToken = tokenStorage.getToken();
    if (currentToken && !isProjectInJwt(currentToken, project.id)) {
      const rt = tokenStorage.getRefreshToken();
      if (rt) {
        try {
          const res = await api.get<{ data?: { token: string; refreshToken: string } }>(
            `/api/auth/refresh-token/${rt}`
          );
          const d = (res as any).data?.data ?? (res as any).data;
          if (d?.token) tokenStorage.setTokens(d.token, d.refreshToken ?? rt);
        } catch {
          // silent — the access token will refresh naturally on next 401
        }
      }
    }

    // Fetch the member role for this project immediately
    membersApi.getMyRole()
      .then((res) => {
        const role = res.data?.data?.memberRole ?? null;
        const memberId = res.data?.data?.projectMemberId ?? null;
        setActiveMemberRole(role);
        setActiveProjectMemberId(memberId);
        setIsMemberInactive(false);
      })
      .catch((err: any) => {
        setActiveMemberRole(null);
        setActiveProjectMemberId(null);
        const status = err?.response?.status;
        const msg = String(err?.response?.data?.error || err?.response?.data?.message || '');
        if (status === 403 || status === 401 || msg.toLowerCase().includes('inactive')) {
          setIsMemberInactive(true);
        }
      });
  };

  const disableMembershipLocally = () => {
    setActiveProjectState(prev => prev ? { ...prev, membershipEnabled: false } : prev);
  };

  return (
    <ProjectContext.Provider
      value={{
        projects, activeProject, setActiveProject, isLoading, refetch: fetchProjects,
        activeMemberRole, activeProjectMemberId,
        activeMembershipExpiry, isMembershipExpired, isMemberInactive,
        disableMembershipLocally, bumpJwtVersion,
      }}
    >
      {children}
    </ProjectContext.Provider>
  );
}

export function useProject() {
  const ctx = useContext(ProjectContext);
  if (!ctx) throw new Error('useProject must be used within ProjectProvider');
  return ctx;
}

