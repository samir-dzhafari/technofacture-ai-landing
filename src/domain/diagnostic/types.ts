export type Axis = 'M' | 'D' | 'T' | 'O' | 'E' | 'P';
export type Archetype = 'OBS' | 'PILOT' | 'PART' | 'VIBE' | 'PRAG' | 'IND';
export interface Option {
	id: string;
	label: string;
	score?: number | null;
}
export interface Question {
	id: number;
	title: string;
	options: Option[];
	max: number;
	exclusive: string[];
	comment?: string;
	experience?: {stages: string[]; methods: Option[]; outcomes: Option[]};
}
export interface Answer {
	ids: string[];
	method?: string;
	outcome?: string;
	comment?: string;
}
export type Answers = Record<number, Answer> & {company: {industry: string; size: string}};
export interface Recommendation {
	range: string;
	meaning: string;
	action: string;
	watch: string;
}
export interface Profile {
	name: string;
	slogan: string;
	description: string;
	action: string;
	art: string;
	tag: string;
}
export interface DiagnosticResult {
	status: 'ok';
	rule_version: string;
	archetype_id: Archetype | null;
	matched_rule: number;
	confidence: 'preliminary' | 'standard';
	conflict: boolean;
	conflict_confirmed: boolean;
	profile: Profile;
	reason: string;
	scores: Record<Axis, number | null>;
	known_count: number;
	profile_index: number | null;
	status_labels: Record<Axis, string>;
	strengths: Axis[];
	priorities: Axis[];
	unknown_barriers: Axis[];
	data_focus: boolean;
	axis_recommendations: Record<Axis, Recommendation | null>;
	research_segment: Answers['company'];
	experience: {method: string | null; outcome: string | null};
}
export type Evaluation =
	| DiagnosticResult
	| {status: 'invalid'; errors: string[]}
	| {status: 'requires_confirmation'; conflict: true};
