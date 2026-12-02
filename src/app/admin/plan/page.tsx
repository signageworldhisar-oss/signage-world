import { requireAdmin } from "@/lib/admin/session";
import PlanBuilder from "@/components/admin/PlanBuilder";

export default async function NewPlanPage() {
  await requireAdmin();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold">Upload a new plan</h1>
        <p className="text-sm text-muted">Add a folder of images and a captions file. Check the days, then schedule them all at once.</p>
      </div>
      <PlanBuilder />
    </div>
  );
}
