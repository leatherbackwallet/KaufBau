/** Centred card wrapper used by all auth pages. */
export function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-zinc-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-sm border border-zinc-200 p-8">
        <div className="mb-6 text-center">
          <span className="text-2xl font-bold tracking-tight text-zinc-900">KaufBau</span>
        </div>
        {children}
      </div>
    </div>
  );
}
