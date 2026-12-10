import type { ProjectType } from '../types';

export interface SampleRequest {
  id: string;
  label: string;
  projectType: ProjectType;
  requestText: string;
  sampleReply: string;
}

export const SAMPLE_REQUESTS: SampleRequest[] = [
  {
    id: 'bakery',
    label: 'Bakery Website',
    projectType: 'web',
    requestText:
      'Hi, I need a simple website for my bakery. It should look modern and have online ordering. I need it ASAP and it should be cheap.',
    sampleReply:
      'Thanks for asking! We need 4 pages: Home, Menu, About, and Contact. Customers should browse our 18 pastries, pay online with Stripe, and choose store pickup only (no delivery). We will send all photos and menu text by Friday. Launch target is May 15, budget is $1,200 to $1,500, we already own sweetcrumb.com on Namecheap, and I will give final sign-off after 2 revision rounds. Look at tartinebakery.com for the clean style we like.',
  },
  {
    id: 'branding',
    label: 'Coffee Brand Kit',
    projectType: 'branding',
    requestText:
      'Hey! Launching a specialty coffee roaster called Roastline and need a clean logo and brand kit soon. Keep it affordable and user-friendly for packaging.',
    sampleReply:
      'We need a primary logo, monochrome badge mark, color palette, and typography sheet in SVG and print PDF formats. Target audience is specialty coffee buyers aged 25-40. Budget is $900, deadline is June 1, and our founder Maya will approve after 2 concept rounds.',
  },
  {
    id: 'software',
    label: 'Booking App MVP',
    projectType: 'software',
    requestText:
      'We want a web app for our fitness studio with class booking and a few admin screens. Needs to look modern and launch quickly.',
    sampleReply:
      'Two roles: members who book classes and pay via Stripe, and studio admins who manage schedules. We have Figma wireframes ready, need it deployed on our Vercel account by July 10, budget is $3,500, and our ops manager approves after staging QA.',
  },
];

export const PROJECT_TYPE_LABELS: Record<ProjectType, string> = {
  web: 'Web Dev',
  branding: 'Branding',
  content: 'Content',
  software: 'App / Software',
};
