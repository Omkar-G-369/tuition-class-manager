import { TeacherAssignments } from '@/components/team/TeacherAssignments';
export default async function TeacherPage({ params, searchParams }: {
  params: Promise<{ userId: string }>; searchParams: Promise<{ error?: string | string[]; saved?: string | string[]; tab?: string | string[] }>;
}) {
  return <TeacherAssignments target={(await params).userId} searchParams={await searchParams} />;
}
