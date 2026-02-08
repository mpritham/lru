import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatWaitTime(minutes: number): string {
  if (minutes < 1) return 'Less than a minute';
  if (minutes === 1) return '1 minute';
  if (minutes < 60) return `${minutes} minutes`;
  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;
  if (remaining === 0) return `${hours}h`;
  return `${hours}h ${remaining}m`;
}

export function formatTicketNumber(ticket: string): string {
  return ticket.toUpperCase();
}

export function getPositionText(position: number): string {
  if (position === 0) return "You're next!";
  if (position === 1) return '1 person ahead';
  return `${position} people ahead`;
}

export function generateCustomerToken(): string {
  if (typeof window === 'undefined') return '';
  const stored = localStorage.getItem('qflow_customer_token');
  if (stored) return stored;
  const token = crypto.randomUUID();
  localStorage.setItem('qflow_customer_token', token);
  return token;
}
