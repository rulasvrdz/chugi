'use server';

import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

// El login (correo, luego contraseña o código) vive en login/actions.ts (CHUG-55).

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/login');
}
