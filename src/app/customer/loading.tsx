export default function CustomerLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="space-y-2">
        <div className="h-7 w-36 bg-slate-200 rounded-lg" />
        <div className="h-4 w-48 bg-slate-200/70 rounded" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="bg-white rounded-xl border border-slate-200 p-5 h-28"
          >
            <div className="h-4 w-28 bg-slate-200 rounded" />
            <div className="h-8 w-24 bg-slate-200 rounded mt-4" />
          </div>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="h-5 w-44 bg-slate-200 rounded" />
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-16 bg-slate-100 rounded-lg" />
        ))}
      </div>
    </div>
  );
}
