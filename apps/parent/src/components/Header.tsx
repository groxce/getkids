import { Link, useNavigate } from "react-router-dom";
import { useStore } from "../store";

export function Header() {
  const parent = useStore((s) => s.parent);
  const logout = useStore((s) => s.logout);
  const nav = useNavigate();

  return (
    <header className="border-b bg-white">
      <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
        <Link to="/" className="font-semibold text-slate-900">
          GetKids <span className="text-slate-400 font-normal">parent</span>
        </Link>
        {parent ? (
          <div className="flex items-center gap-3 text-sm">
            <Link to="/settings/notifications" className="text-slate-600 hover:underline">
              Notifications
            </Link>
            <Link to="/audit" className="text-slate-600 hover:underline">
              Audit
            </Link>
            <Link to="/privacy" className="text-slate-600 hover:underline">
              Privacy
            </Link>
            <span className="text-slate-600">{parent.email}</span>
            <button
              onClick={() => {
                logout();
                nav("/login");
              }}
              className="px-2 py-1 rounded border text-slate-700 hover:bg-slate-100"
            >
              Sign out
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-3 text-sm">
            <Link to="/login" className="text-slate-600 hover:underline">
              Sign in
            </Link>
            <Link to="/register" className="text-slate-600 hover:underline">
              Register
            </Link>
          </div>
        )}
      </div>
    </header>
  );
}
