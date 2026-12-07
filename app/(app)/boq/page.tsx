import { redirect } from 'next/navigation';
import { currentProject } from '@/lib/auth';
export default async function P() { const { project } = await currentProject(); redirect(`/boq/${project.id}`); }
