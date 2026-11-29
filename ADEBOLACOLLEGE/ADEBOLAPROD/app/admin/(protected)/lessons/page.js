import { redirect } from 'next/navigation';

export default function LegacyLessonsAdminPage() {
  redirect('/admin/courses?view=curriculum');
}
