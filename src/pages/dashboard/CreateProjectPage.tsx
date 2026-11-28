import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import { PlusCircle, ArrowUpCircle } from 'lucide-react';
import { useProject } from '@/contexts/ProjectContext';
import { projectsApi } from '@/api/projects';
import { Card, CardContent, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

export default function CreateProjectPage() {
  const navigate = useNavigate();
  const { refetch, setActiveProject } = useProject();
  const [form, setForm] = useState({
    name: '',
    projectSlug: '',
  });
  const [errorMsg, setErrorMsg] = useState('');

  const createMutation = useMutation({
    mutationFn: async () => {
      const slug = form.projectSlug.toLowerCase().replace(/\s+/g, '-');
      return projectsApi.create({
        name: form.name,
        projectSlug: slug,
      });
    },
    onSuccess: (res) => {
      const newProject = (res as any)?.data?.data ?? (res as any)?.data;
      refetch();
      if (newProject?.id) setActiveProject(newProject);
      navigate('/dashboard');
    },
    onError: (err: any) => setErrorMsg(err?.response?.data?.error || 'Failed to create association. The slug may already be taken.'),
  });

  const handleSlugFromName = (name: string) => {
    setForm({
      ...form,
      name,
      projectSlug: name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, ''),
    });
  };

  const isValid = form.name && form.projectSlug;

  return (
    <div className="max-w-lg mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">Create New Association</h1>
        <p className="text-sm text-gray-500 mt-0.5">Set up a new association on Containerverse Membership</p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <PlusCircle size={20} className="text-[#7950f2]" />
            <h3 className="font-bold text-gray-900">Association Details</h3>
          </div>
        </CardHeader>
        <CardContent>
          {errorMsg && !errorMsg.startsWith('PLAN_LIMIT:') && (
            <div className="mb-4 px-4 py-3 rounded-xl bg-red-50 border border-red-100 text-red-600 text-sm">
              {errorMsg}
            </div>
          )}
          {errorMsg && errorMsg.startsWith('PLAN_LIMIT:') && (
            <div className="mb-4 px-4 py-4 rounded-xl bg-amber-50 border border-amber-200 space-y-2">
              <div className="flex items-start gap-2">
                <ArrowUpCircle size={18} className="text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-amber-800">Association Limit Reached</p>
                  <p className="text-xs text-amber-700 mt-0.5">{errorMsg.replace('PLAN_LIMIT: ', '')}</p>
                </div>
              </div>
              <a
                href="/subscribe"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block mt-1 px-4 py-1.5 text-xs font-semibold text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 transition-colors"
              >
                Upgrade Plan
              </a>
            </div>
          )}
          <div className="space-y-4">
            <Input
              label="Association Name"
              placeholder="e.g. Malaysia Travel Association"
              value={form.name}
              onChange={(e) => handleSlugFromName(e.target.value)}
            />
            <div>
              <Input
                label="URL Slug"
                placeholder="malaysia-travel-association"
                value={form.projectSlug}
                onChange={(e) =>
                  setForm({ ...form, projectSlug: e.target.value.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '') })
                }
              />
              <p className="text-xs text-gray-400 mt-1">
                Your association URL: cv-membership-demo.containerverse.cloud/<strong>{form.projectSlug || 'your-slug'}</strong>
              </p>
            </div>

            <div className="flex gap-3 pt-2">
              <Button
                onClick={() => createMutation.mutate()}
                loading={createMutation.isPending}
                disabled={!isValid}
                className="flex-1"
              >
                Create Association
              </Button>
              <Button variant="ghost" onClick={() => navigate('/dashboard')}>
                Cancel
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
