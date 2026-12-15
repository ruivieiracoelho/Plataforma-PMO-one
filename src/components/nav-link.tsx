"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export default function NavLink({ href, children }: { href: string; children: ReactNode }) {
  const p = usePathname();
  const ativo = href === "/" ? p === "/" : p.startsWith(href);
  return (
    <Link href={href} aria-current={ativo ? "page" : undefined}
      className={`flex items-center rounded-md px-3 py-1.5 ${ativo ? "bg-slate-900 text-white" : "text-slate-700 hover:bg-slate-100"}`}>
      {children}
    </Link>
  );
}
