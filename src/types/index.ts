// ─── Auth ────────────────────────────────────────────────────────────────────
export interface LoginRequest {
  identifierType: 'EMAIL';
  identifier: string;
  password: string;
}

export interface RegisterRequest {
  identifierType: 'EMAIL';
  identifier: string;
  password: string;
  firstName?: string;
  lastName?: string;
  createBy?: string;
  invitationToken?: string;
}

export interface AuthTokens {
  token: string;
  refreshToken: string;
}

export interface LoginResponse {
  requires2FA: boolean;
  twoFAToken?: string;
  token?: string;
  refreshToken?: string;
}

export interface Setup2FAResponse {
  secret: string;
  qrCode: string;
}

export interface AuthUser {
  id: string;
  email: string;
  firstName?: string;
  lastName?: string;
  avatarUrl?: string;
  emailVerified?: boolean;
  totpEnabled?: boolean;
  uiTheme?: string;
  appProjectList?: string[];
  phone?: string;
  dateOfBirth?: string;
  gender?: string;
  identityNumber?: string;
  incomeTaxNo?: string;
  nationality?: string;
  // Subscription (owner-level)
  subscriptionPeriod?: string;
  subscriptionStartedAt?: string;
  subscriptionExpiresAt?: string;
}

// ─── App Project (Tenant / Guild) ────────────────────────────────────────────
export interface AppProject {
  id: string;
  projectSlug: string;
  name: string;
  description?: string;
  appProjectTierId: string;
  projectStatus: 'Y' | 'N';
  createBy: string;
  ownerId?: string;
  allowPublicJoin: boolean;
  // Tier (preloaded)
  tier?: {
    id: string;
    tierCode: string;
    tierName: string;
    tierLevel: number;
    maxMembers: number;
    maxProjects: number;
    priceMonthly: number;
    priceYearly: number;
    currency: string;
    features: string;
  };
  // Branding
  logoUrl?: string;
  bannerUrl?: string;
  policyUrl?: string;
  // Contact & Location
  contactPhone?: string;
  contactEmail?: string;
  website?: string;
  address?: string;
  city?: string;
  state?: string;
  postcode?: string;
  // Legal & Social
  registrationNumber?: string;
  taxNumber?: string;
  facebookUrl?: string;
  instagramUrl?: string;
  timezone?: string;
  // Membership settings
  membershipEnabled: boolean;
  membershipFeeMonthly: number;
  membershipFeeYearly: number;
  membershipCurrency?: string;
  membershipAllowMonthly?: boolean;
  membershipAllowYearly?: boolean;
  membershipAllowOnline?: boolean;
  membershipAllowWallet?: boolean;
  membershipAllowPoints?: boolean;
  membershipFeePointsMonthly?: number;
  membershipFeePointsYearly?: number;
  membershipWalletTypeId?: string;
  defaultCurrency: string;
  defaultCountry: string;
  // Birthday Voucher settings
  birthdayVoucherEnabled?: boolean;
  birthdayVoucherAmount?: number;
  birthdayVoucherMinSpend?: number;
  birthdayVoucherDaysBefore?: number;
  birthdayVoucherDaysAfter?: number;
}

export interface CreateAppProjectRequest {
  projectSlug: string;
  name: string;
}

// ─── Member Ranking ──────────────────────────────────────────────────────────
export interface MemberRanking {
  id: string;
  appProjectId: string;
  code: string;
  name: string;
  description: string;
  icon?: string;
  cardBgColor?: string;
  cardBgImageUrl?: string;
  cardFontColor?: string;
  priority: number;
  isEnabled: 'Y' | 'N';
  isDefault: boolean;
}

export interface SaveMemberRankingRequest {
  id?: string;
  code: string;
  name: string;
  description: string;
  icon?: string;
  cardBgColor?: string;
  cardBgImageUrl?: string;
  cardFontColor?: string;
}

export interface RankingOrderItem {
  id: string;
  priority: number;
}

export interface UpdateMemberRequest {
  memberId: string;
  memberStatus?: 'Y' | 'N';
  memberRankingId?: string; // empty string = clear
  memberRole?: 'project_admin' | 'admin' | 'user';
  membershipExpiresAt?: string; // ISO 8601; nil = no change
  // Member profile fields
  occupation?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  defaultAddressId?: string;
  adminNotes?: string;
  // User identity fields
  firstName?: string;
  lastName?: string;
  phone?: string;
  dateOfBirth?: string;
  gender?: string;
  identityNumber?: string;
  incomeTaxNo?: string;
  nationality?: string;
}

export interface UpdateMyMemberRequest {
  occupation?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  defaultAddressId?: string;
}

// ─── Project Member ───────────────────────────────────────────────────────────
export interface ProjectMember {
  id: string;
  appProjectId: string;
  userAccountId: string;
  memberRankingId: string;
  memberRole: 'project_admin' | 'admin' | 'user';
  memberStatus: 'Y' | 'N';
  memberNo: string;
  email: string;
  firstName: string;
  lastName: string;
  createdAt: string;
  rankingName?: string;
  rankingIcon?: string;
  membershipExpiresAt?: string;
  // Extended profile
  occupation?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  defaultAddressId?: string;
  adminNotes?: string;
  // Joined user identity fields (read-only from user account)
  phone?: string;
  dateOfBirth?: string;
  gender?: string;
  nationality?: string;
  identityNumber?: string;
  incomeTaxNo?: string;
}

// ─── Invitation ───────────────────────────────────────────────────────────────
export interface InvitationInfo {
  token: string;
  projectName: string;
  projectSlug: string;
  email: string;      // empty when not email-targeted
  expiresAt: string;
}

export interface AddMemberRequest {
  projectSlug: string;
  email: string;
  password?: string;
  firstName?: string;
  lastName?: string;
  memberRole?: 'project_admin' | 'admin' | 'user';
}

// ─── Points ──────────────────────────────────────────────────────────────────
export interface PointsBalance {
  projectMemberId: string;
  appProjectId: string;
  totalPoints: number;
}

export interface PointsHistory {
  id: string;
  projectMemberId: string;
  appProjectId: string;
  points: number;
  actionType: string;
  description: string;
  createdAt: string;
}

export interface AwardPointsRequest {
  projectMemberId: string;
  points: number;
  actionType: string;
  description: string;
}

export interface PointsRule {
  id: string;
  appProjectId: string;
  actionType: string;
  points: number;
  description: string;
  isActive: boolean;
}

// ─── Referral ─────────────────────────────────────────────────────────────────
export interface ReferralCode {
  id: string;
  projectMemberId: string;
  appProjectId: string;
  code: string;
}

export interface ReferralTracking {
  id: string;
  appProjectId: string;
  referrerMemberId: string;
  newMemberId: string;
  referralCode: string;
  createdAt: string;
}

export interface ReferralTrackingEnriched {
  id: string;
  referralCode: string;
  referrerMemberId: string;
  referrerFirstName: string;
  referrerLastName: string;
  referrerMemberNo: string;
  referrerEmail: string;
  newMemberId: string;
  newFirstName: string;
  newLastName: string;
  newMemberNo: string;
  newEmail: string;
  createdAt: string;
}

export interface PublicProjectInfo {
  projectSlug: string;
  projectName: string;
  allowPublicJoin: boolean;
  referrerFirstName?: string;
  referrerLastName?: string;
  referrerMemberNo?: string;
}

// ─── Wallet ───────────────────────────────────────────────────────────────────
export interface DynamicWalletType {
  id: string;
  code: string;
  name: string;
  description: string;
  currency: string;
  appProjectId: string;
}

export interface DynamicWallet {
  id: string;
  projectMemberId: string;
  dynamicWalletTypeId: string;
  isEnabled: 'Y' | 'N';
  balance: number;
}

export interface WalletTransaction {
  id: string;
  projectMemberId: string;
  dynamicWalletId: string;
  dynamicWalletTypeId: string;
  amountIn: number;
  amountOut: number;
  refNo: string;
  description: string;
  remarks: string;
  createdBy?: string;
  createdAt: string;
  projectMember?: ProjectMember;
}

// ─── Pagination ───────────────────────────────────────────────────────────────
export interface DslCriteria {
  [key: string]: unknown;
}

export interface PageableRequest {
  dslCriteria?: DslCriteria;
  page?: number;
  pageSize?: number;
  cursor?: string;
}

export interface PageableResponse<T> {
  content: T[];
  cursor?: string;
  hasNext: boolean;
  totalElements?: number;
}

// ─── Base Response ────────────────────────────────────────────────────────────
export interface BaseResponse<T> {
  data: T;
  message?: string;
}

// ─── API Error ────────────────────────────────────────────────────────────────
export interface ProblemDetail {
  type: string;
  title: string;
  status: number;
  detail: string;
  instance: string;
}

// ─── Events ──────────────────────────────────────────────────────────────────

export type EventStatus = 'draft' | 'published' | 'cancelled' | 'ended';
export type PaymentMethod = 'free' | 'wallet' | 'points' | 'online';
export type TicketStatus = 'valid' | 'used' | 'cancelled';
export type OrderStatus = 'pending' | 'paid' | 'failed' | 'refunded' | 'cancelled';

export interface EventTicketTypeRanking {
  id: string;
  eventTicketTypeId: string;
  memberRankingId: string;
}

export interface EventTicketType {
  id: string;
  eventId: string;
  name: string;
  description: string;
  price: number;
  pointsPrice: number;
  paymentMethods: string; // raw JSON from backend
  paymentMethodList?: string[]; // decoded by backend on detail endpoint
  maxQuantity: number;
  soldCount: number;
  isActive: boolean;
  voucherEnabled: boolean;
  sortOrder: number;
  allowedRankings: EventTicketTypeRanking[];
  allowedWalletTypeId?: string;
  currency?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TicketTypeDetail extends EventTicketType {
  canPurchase: boolean;
  paymentMethodList: string[];
}

export interface Event {
  id: string;
  appProjectId: string;
  title: string;
  description: string;
  bannerUrl: string;
  location: string;
  startAt: string;
  endAt: string;
  maxCapacity: number;
  status: EventStatus;
  createdByMemberId: string;
  createdAt: string;
  updatedAt: string;
  ticketTypes: EventTicketType[];
}

export interface EventDetail extends Event {
  ticketTypes: TicketTypeDetail[];
  totalSoldCount: number;
  isAtCapacity: boolean;
}

export interface CalendarEvent {
  id: string;
  title: string;
  description: string;
  location: string;
  startAt: string;
  endAt: string;
  status: EventStatus;
  bannerUrl: string;
  isCalendarOnly: boolean;
}

export interface CalendarNote {
  id: string;
  appProjectId: string;
  title: string;
  description: string;
  date: string; // ISO 8601 date
  color: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface SaveTicketTypeRequest {
  id?: string;
  name: string;
  description?: string;
  price: number;
  pointsPrice: number;
  paymentMethods: string[];
  maxQuantity: number;
  isActive: boolean;
  voucherEnabled: boolean;
  sortOrder: number;
  allowedRankings: string[];
  allowedWalletTypeId?: string;
  currency?: string;
}

export interface PurchaseTicketRequest {
  eventId: string;
  ticketTypeId: string;
  quantity: number;
  paymentMethod: PaymentMethod;
  walletTypeId?: string;
  paymentRef?: string;
  voucherCode?: string;
}

export interface Order {
  id: string;
  appProjectId: string;
  projectMemberId: string;
  orderType: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  pointsAmount: number;
  earnPointsAmount: number;
  walletAmount: number;
  totalAmount: number;
  walletTypeId?: string;
  paymentRef: string;
  notes: string;
  shippingAddress: string;
  voucherCode?: string;
  discountAmount?: number;
  createdAt: string;
  updatedAt: string;
  items?: OrderItem[];
}

export interface OrderItem {
  id: string;
  orderId: string;
  itemType: string;
  referenceId: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  pointsPrice: number;
  metadata: string;
  createdAt: string;
}

export interface EventTicket {
  id: string;
  orderId: string;
  orderItemId: string;
  eventId: string;
  ticketTypeId: string;
  projectMemberId: string;
  ticketNo: string;
  qrToken: string;
  status: TicketStatus;
  checkedInAt?: string;
  checkedInById?: string;
  createdAt: string;
  event?: Event;
  ticketType?: EventTicketType;
}

export type MerchandiseStatus = 'draft' | 'published' | 'archived';
export type ShippingStatus = 'new' | 'picking' | 'packed' | 'shipped';

export interface MerchandiseVariant {
  id: string;
  productId: string;
  name: string;
  sku: string;
  attributes: string;
  imageUrl: string;
  price: number;
  pointsPrice: number;
  earnPoints: number;
  stockOnHand: number;
  stockReserved: number;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ShippingAddress {
  recipientName: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  postcode: string;
  country: string;
}

export interface MerchandiseProduct {
  id: string;
  appProjectId: string;
  eventId?: string;
  title: string;
  description: string;
  imageUrl: string;
  category: string;
  currency: string;
  status: MerchandiseStatus;
  paymentMethods: string;
  allowedWalletTypeIds: string;
  voucherEnabled: boolean;
  visibleFrom?: string;
  visibleUntil?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  variants: MerchandiseVariant[];
}

export interface MerchandiseFulfillment {
  id: string;
  orderId: string;
  shippingStatus: ShippingStatus;
  trackingNumber: string;
  courier: string;
  notes: string;
  updatedBy?: string;
  updatedAt: string;
  createdAt: string;
}

export interface PickingListItem {
  variantId: string;
  productId: string;
  productName: string;
  variantName: string;
  sku: string;
  totalQty: number;
}

export interface PackingOrderItem {
  variantId: string;
  productName: string;
  variantName: string;
  sku: string;
  imageUrl: string;
  currency: string;
  quantity: number;
  unitPrice: number;
}

export interface PackingOrder {
  orderId: string;
  orderRef: string;
  status: string;
  shippingStatus: ShippingStatus;
  shippingAddress?: ShippingAddress;
  recipientName: string;
  phone: string;
  memberName: string;
  items: PackingOrderItem[];
  fulfillment?: MerchandiseFulfillment;
  createdAt: string;
}

export interface MerchandiseOrderItemView {
  id: string;
  productId: string;
  variantId: string;
  productName: string;
  variantName: string;
  imageUrl: string;
  currency: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  pointsPrice: number;
}

export interface MerchandiseOrderAdminView {
  order: Order;
  fulfillment?: MerchandiseFulfillment;
  merchandiseItems?: MerchandiseOrderItemView[];
}

export interface AddressBook {
  id: string;
  appProjectId: string;
  projectMemberId: string;
  label: string;
  recipientName: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  postcode: string;
  country: string;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

// ─── Membership Subscription ─────────────────────────────────────────────────
export interface MembershipStatus {
  membershipEnabled: boolean;
  membershipExpiresAt: string | null; // ISO8601 or null
  isExpired: boolean;
  feeMonthly: number;
  feeYearly: number;
  defaultCurrency: string;
  feePointsMonthly: number;
  feePointsYearly: number;
}

export interface MembershipRenewRequest {
  period: 'monthly' | 'yearly';
  paymentMethod: PaymentMethod;
  walletTypeId?: string;
}

export interface MembershipPayPalOrderRequest {
  period: 'monthly' | 'yearly';
  returnUrl: string;
  cancelUrl: string;
}

export interface MembershipPayPalCaptureRequest {
  paypalOrderId: string;
  period: 'monthly' | 'yearly';
}

export interface MembershipRenewResult {
  order: Order;
  expiresAt: string;
  message: string;
}

export interface MembershipPayPalOrderResult {
  paypalOrderId: string;
  approveUrl: string;
}

// ─── Affiliate ────────────────────────────────────────────────────────────────
export type AffiliatePlanType = 'direct_referral' | 'two_level_reward';

export interface AffiliatePlan {
  id: string;
  appProjectId: string;
  planType: AffiliatePlanType;
  currency: string;
  commissionRate: number;
  walletTypeId: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AffiliateTransaction {
  id: string;
  appProjectId: string;
  affiliatePlanId: string;
  earnerMemberId: string;
  sourceMemberId: string;
  orderType: string;
  orderRef: string;
  saleAmount: number;
  commissionRate: number;
  commissionAmount: number;
  currency: string;
  level: number;
  createdAt: string;
  earnerFirstName?: string;
  earnerLastName?: string;
  earnerMemberNo?: string;
  sourceFirstName?: string;
  sourceLastName?: string;
  sourceMemberNo?: string;
}

export interface AffiliateEarningsSummary {
  currency: string;
  totalCommission: number;
  transactionCount: number;
}

export interface CreateAffiliatePlanRequest {
  planType: AffiliatePlanType;
  currency: string;
  commissionRate: number;
  walletTypeId: string;
  isActive?: boolean;
}

export interface UpdateAffiliatePlanRequest {
  commissionRate?: number;
  walletTypeId?: string;
  isActive?: boolean;
}
