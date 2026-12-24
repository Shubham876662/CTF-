// TypeScript models mirroring the 24 PostgreSQL tables in database/schema.sql

export type UserRoleType = 'developer' | 'admin' | 'organizer' | 'player';
export type EventStatus = 'draft' | 'upcoming' | 'live' | 'paused' | 'completed' | 'cancelled';
export type ParticipationType = 'individual' | 'team' | 'both';
export type VisibilityType = 'public' | 'private' | 'unlisted';
export type DifficultyLevel = 'easy' | 'medium' | 'hard';
export type CategorySlug = 'web' | 'crypto' | 'forensics' | 'reverse' | 'misc';
export type QualityStatus = 'pending' | 'passed_basic' | 'needs_review' | 'failed';
export type PublicationStatus = 'draft' | 'approved' | 'published' | 'archived';
export type InstanceStatus = 'starting' | 'running' | 'stopped' | 'expired' | 'error';
export type EnquiryType = 'General Enquiry' | 'Host a CTF' | 'Pricing' | 'Technical Support';
export type EnquiryStatus = 'New' | 'In Progress' | 'Resolved';

export interface User {
  id: string;
  full_name: string;
  email: string;
  password_hash?: string;
  organization: string;
  phone?: string;
  avatar_url?: string;
  is_active: boolean;
  created_at: string;
}

export interface UserRole {
  id: string;
  user_id: string;
  role: UserRoleType;
  assigned_at: string;
}

export interface Category {
  id: string;
  slug: CategorySlug;
  name: string;
  description: string;
  icon_name: string;
  sort_order: number;
}

export interface EventRecord {
  id: string;
  organizer_id: string;
  organizer_name: string;
  name: string;
  slug: string;
  short_description: string;
  full_description: string;
  banner_theme: 'cyber' | 'web' | 'forensics' | 'crypto';
  banner_url?: string;
  start_at: string;
  end_at: string;
  registration_deadline: string;
  categories: CategorySlug[];
  participation_type: ParticipationType;
  min_team_size: number;
  max_team_size: number;
  max_participants: number;
  rules: string;
  prizes: string;
  points_config: { easy: number; medium: number; hard: number };
  visibility: VisibilityType;
  status: EventStatus;
  created_at: string;
}

export interface Team {
  id: string;
  event_id: string;
  name: string;
  invite_code: string;
  leader_id: string;
  created_at: string;
}

export interface TeamMember {
  id: string;
  team_id: string;
  user_id: string;
  role: 'leader' | 'member';
  joined_at: string;
}

export interface EventRegistration {
  id: string;
  event_id: string;
  user_id: string;
  team_id?: string;
  participation_mode: 'individual' | 'team';
  status: 'pending' | 'confirmed' | 'rejected' | 'withdrawn';
  registered_at: string;
}

export interface ChallengeTemplate {
  id: string;
  category_slug: CategorySlug;
  code: string;
  name: string;
  module_type: string;
  requires_docker: boolean;
  default_difficulty: DifficultyLevel;
  description_template: string;
  is_active: boolean;
}

export interface GenerationJob {
  id: string;
  event_id: string;
  created_by: string;
  total_count: number;
  easy_count: number;
  medium_count: number;
  hard_count: number;
  selected_categories: CategorySlug[];
  selected_modules: string[];
  points_distribution: { easy: number; medium: number; hard: number };
  enable_hints: boolean;
  use_seed_randomization: boolean;
  random_seed: string;
  current_step: number; // 1..6
  status: 'queued' | 'running' | 'completed' | 'failed' | 'partial';
  error_message?: string;
  created_at: string;
  completed_at?: string;
}

export interface ChallengeHint {
  id: string;
  challenge_id: string;
  sort_order: number;
  content: string;
  cost_points: number;
}

export interface QualityCheck {
  id: string;
  challenge_id: string;
  check_name: string;
  status: 'pass' | 'warn' | 'fail';
  details: string;
  checked_at: string;
}

export interface DifficultyPrediction {
  id: string;
  challenge_id: string;
  predicted_difficulty: DifficultyLevel;
  confidence: number;
  model_used: string;
  feature_summary: string;
  predicted_at: string;
}

export interface ChallengeArtifact {
  name: string;
  size: string;
  mime_type: string;
  content_preview: string;
  data_url?: string;
}

export interface Challenge {
  id: string;
  template_id?: string;
  generation_job_id?: string;
  category_slug: CategorySlug;
  module_type: string;
  title: string;
  description: string;
  story_context: string;
  difficulty: DifficultyLevel;
  points: number;
  requires_docker: boolean;
  parameters: Record<string, string | number>;
  artifacts: ChallengeArtifact[];
  quality_status: QualityStatus;
  publication_status: PublicationStatus;
  quality_report?: Record<string, any> | null;
  design_info?: Record<string, any> | null;
  created_at: string;
}

export interface EventChallenge {
  id: string;
  event_id: string;
  challenge_id: string;
  points_override?: number;
  is_visible: boolean;
  added_at: string;
}

export interface DockerImage {
  id: string;
  challenge_id: string;
  image_name: string;
  tag: string;
  digest: string;
  build_status: 'building' | 'ready' | 'failed';
  resource_limits: { cpu: string; memory: string; pids: number };
  built_at: string;
}

export interface ChallengeInstance {
  id: string;
  event_id: string;
  challenge_id: string;
  docker_image_id?: string;
  user_id?: string;
  team_id?: string;
  container_id: string;
  access_url: string;
  status: InstanceStatus;
  cpu_usage_pct: number;
  memory_usage_mb: number;
  started_at: string;
  expires_at: string;
  stopped_at?: string;
}

// Kept private to server-side / validation store; never exposed in Player API responses
export interface InstanceFlagRecord {
  id: string;
  event_id: string;
  challenge_id: string;
  instance_id?: string;
  registration_id: string;
  flag_hmac_digest: string;
  // Prototype helper only for local interactive verification & simulated instance display
  demo_flag_token: string;
  key_version: number;
  created_at: string;
}

export interface Submission {
  id: string;
  event_id: string;
  challenge_id: string;
  user_id: string;
  team_id?: string;
  submitted_flag_hash: string;
  submitted_preview: string;
  is_correct: boolean;
  points_awarded: number;
  submitted_at: string;
}

export interface ScoreRecord {
  id: string;
  event_id: string;
  user_id?: string;
  team_id?: string;
  display_name: string;
  solved_count: number;
  total_points: number;
  last_solve_at: string;
}

export interface CertificateTemplate {
  id: string;
  event_id: string;
  name: string;
  branding_org: string;
  accent_color: string;
  subtitle: string;
  signature_name: string;
  created_at: string;
}

export interface CertificateRecord {
  id: string;
  certificate_code: string;
  template_id?: string;
  event_id: string;
  user_id: string;
  achievement: string;
  rank_label: string;
  pdf_file_path: string;
  status: 'issued' | 'revoked';
  issued_at: string;
  revoked_at?: string;
}

export interface PricingPlan {
  id: string;
  code: 'FREE' | 'PRO' | 'COLLEGE' | string;
  name: string;
  price_display: string;
  price_inr: number | null;
  billing_type: string;
  challenge_limit: number;
  participant_limit: number;
  event_limit: number;
  features: string[];
  is_highlighted: boolean;
  is_available: boolean;
  sort_order: number;
}

export interface ContactMessage {
  id: string;
  full_name: string;
  email: string;
  organization: string;
  phone?: string;
  enquiry_type: EnquiryType;
  subject: string;
  message: string;
  status: EnquiryStatus;
  created_at: string;
}

export interface AuditLog {
  id: string;
  actor_user_id: string;
  actor_name: string;
  action: string;
  entity_type: string;
  entity_id: string;
  details: string;
  created_at: string;
}

export interface PlatformSettings {
  platform_name: string;
  college_lan_mode: boolean;
  lan_subnet: string;
  default_instance_ttl_minutes: number;
  rate_limit_submissions_per_min: number;
  ollama_endpoint: string;
  llm_assistant_enabled: boolean;
}
