import type {Answers, DiagnosticResult} from '../domain/diagnostic/types';

export interface Snapshot {
	id: string;
	owner: string;
	createdAt: string;
	fingerprint: string;
	answers: Answers;
	result: DiagnosticResult;
	pdf?: string;
	pdfTemplateVersion?: string;
	pdfExpiresAt?: string;
}
export interface Session {
	owner: string;
	latest?: string;
	startedAt: string;
}
export type DeliveryStatus =
	| 'pending'
	| 'processing'
	| 'ready'
	| 'sent'
	| 'simulated'
	| 'blocked'
	| 'uncertain'
	| 'failed';
export interface LeadInput {
	type: 'REPORT' | 'MEETING';
	snapshotId: string;
	email: string;
	consent: true;
	idempotencyKey: string;
	name?: string;
	surname?: string;
	company?: string;
	position?: string;
	phone?: string;
	date?: string;
	time?: string;
	tracking?: Record<string, string>;
}
export interface Lead extends LeadInput {
	id: string;
	owner: string;
	createdAt: string;
	consentVersion: string;
	pdfStatus: DeliveryStatus;
	emailStatus: DeliveryStatus;
	submissionStatus: DeliveryStatus;
	submissionId?: string;
}
export interface Job {
	id: string;
	owner: string;
	requestId: string;
	type: 'pdf' | 'email' | 'submission';
	status: 'pending' | 'processing' | 'done' | 'blocked' | 'uncertain' | 'failed';
	attempts: number;
	leaseUntil?: string;
	retryAt?: string;
}
