import { TeacherAssignments } from '@/components/TeacherAssignments';
export default async function MyTeachingPage({ searchParams }: {
  searchParams: Promise<{ error?: string | string[]; saved?: string | string[] }>;
}) {
  return <TeacherAssignments target="me" searchParams={await searchParams} />;
}
