import { TeacherAssignments } from '@/components/team/TeacherAssignments';
export default async function MyTeachingPage({ searchParams }: {
  searchParams: Promise<{ error?: string | string[]; saved?: string | string[]; tab?: string | string[] }>;
}) {
  return <TeacherAssignments target="me" searchParams={await searchParams} />;
}
