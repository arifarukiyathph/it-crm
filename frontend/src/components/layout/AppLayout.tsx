import { useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { navGroups } from "../../config/navigation";

const link = ({ isActive }: { isActive: boolean }) =>
  `block rounded-md px-3 py-1.5 text-sm ${isActive ? "bg-brand text-white" : "text-slate-300 hover:bg-white/10"}`;

export default function AppLayout() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <div className="min-h-screen lg:pl-60">
      <aside className={`fixed inset-y-0 left-0 z-30 w-60 overflow-y-auto bg-ink p-3 lg:visible lg:translate-x-0 ${open ? "" : "invisible -translate-x-full"}`}>
        <p className="px-3 py-2 font-semibold text-white">Business CRM</p>
        <nav>
          <NavLink to="/" end className={link} onClick={close}>Dashboard</NavLink>
          {navGroups.map((g) => (
            <div key={g.title} className="mt-4">
              <p className="px-3 pb-1 text-xs text-slate-400">{g.title}</p>
              {g.items.map((i) => <NavLink key={i.path} to={i.path} className={link} onClick={close}>{i.label}</NavLink>)}
            </div>
          ))}
        </nav>
      </aside>
      {open && <button aria-label="Close menu" className="fixed inset-0 z-20 bg-black/40 lg:hidden" onClick={close} />}
      <header className="border-b bg-white p-3 lg:hidden">
        <button className="rounded-md border px-3 py-1 text-sm" onClick={() => setOpen(true)}>Menu</button>
      </header>
      <main className="mx-auto max-w-7xl p-4 sm:p-6"><Outlet /></main>
    </div>
  );
}
