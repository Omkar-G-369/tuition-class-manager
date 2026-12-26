import { ReactNode } from "react";
import { getMyClass } from "@/lib/classes/classes";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { BottomTabs } from "@/components/BottomTabs";
import { Home, CalendarCheck, Wallet, BookOpen, MoreHorizontal } from "lucide-react";

export default async function ClassLayout({
    children
}: { children: ReactNode }) {

    const myClass = await getMyClass();
    if(!myClass) redirect('/app/new-class');

    const t = await getTranslations('Tabs');


const Items = [
  { href: '/app', label: t('home'), icon: <Home className="h-5 w-5" /> },
  { href: '/app/attendance', label: t('attendance'), icon: <CalendarCheck className="h-5 w-5" /> },
  { href: '/app/fees', label: t('fees'), icon: <Wallet className="h-5 w-5" /> },
  { href: '/app/homework', label: t('homework'), icon: <BookOpen className="h-5 w-5" /> },
  { href: '/app/more', label: t('more'), icon: <MoreHorizontal className="h-5 w-5" /> },
];

    return (
        <>
            <div className="pb-24">
                {children}
            </div>
            <BottomTabs label={t('label')} Items={Items} />
        </>
    )

}