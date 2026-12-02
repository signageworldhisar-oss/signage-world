import { requireAdmin } from "@/lib/admin/session";
import PlanBuilder from "@/components/admin/PlanBuilder";

export default async function NewPlanPage() {
  await requireAdmin();
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-[#032250] sm:text-3xl">Upload a new plan</h1>
        <p className="mt-1 text-sm text-slate-500">Four steps: pictures, captions, check, schedule. A whole month takes a few minutes.</p>
      </div>
      <PlanBuilder />
    </div>
  );
}
