import { createClient } from '@/lib/supabase/server';
import { StampLimitToggle } from './stamp-limit-toggle';

export async function StampLimitSection({
  businessId,
}: {
  businessId: string;
}) {
  const supabase = await createClient();
  const { data } = await supabase
    .from('businesses')
    .select('one_stamp_per_day')
    .eq('id', businessId)
    .maybeSingle();

  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
        Sellos por día
      </h2>
      <StampLimitToggle initial={data?.one_stamp_per_day ?? false} />
    </section>
  );
}
