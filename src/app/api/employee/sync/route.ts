import { NextResponse } from 'next/server';
import { createUserServerClient } from '@/lib/supabaseServer';
import { supabaseAdmin } from '@/lib/supabaseAdmin';

/**
 * Auto-vincula la cuenta de un empleado con su fila en `employees` comparando
 * CUIL o DNI sin guiones ni espacios (por si la farmacia lo cargó con guiones
 * "27-32649855-1" y el empleado se registró sin guiones "27326498551" o al revés).
 */
export async function POST() {
  try {
    const supabase = await createUserServerClient();
    if (!supabase) {
      return NextResponse.json({ linked: false }, { status: 500 });
    }

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'No autenticado.' }, { status: 401 });
    }

    // 1. Si ya está vinculado, devolver directo
    const { data: existing } = await supabaseAdmin
      .from('employees')
      .select('id, cuil, is_affiliate, pharmacies(name)')
      .eq('user_id', user.id)
      .maybeSingle();

    if (existing) {
      return NextResponse.json({ linked: true, employee: existing });
    }

    // 2. Recopilar posibles CUIL/DNI del usuario (de metadata o de sus solicitudes de beneficios)
    const candidatesRaw: string[] = [];
    const metaCuil = (user.user_metadata?.cuil || '').toString().replace(/\D/g, '');
    if (metaCuil.length >= 7) candidatesRaw.push(metaCuil);

    const { data: reqs } = await supabaseAdmin
      .from('benefit_requests')
      .select('metadata')
      .eq('employee_id', user.id)
      .limit(5);

    for (const r of reqs || []) {
      const m = r.metadata as { affiliate_cuil?: string; affiliate_dni?: string } | null;
      const c = (m?.affiliate_cuil || '').replace(/\D/g, '');
      const d = (m?.affiliate_dni || '').replace(/\D/g, '');
      if (c.length >= 7) candidatesRaw.push(c);
      if (d.length >= 7) candidatesRaw.push(d);
    }

    const uniqueDigits = Array.from(new Set(candidatesRaw));
    if (uniqueDigits.length === 0) {
      return NextResponse.json({ linked: false });
    }

    // Extraer DNI (7-8 dígitos centrales si viene CUIL de 11 dígitos)
    const searchTerms = uniqueDigits.map((digits) =>
      digits.length === 11 ? digits.slice(2, 10) : digits
    );

    for (const term of searchTerms) {
      const { data: matches } = await supabaseAdmin
        .from('employees')
        .select('id, cuil, is_affiliate, user_id, pharmacies(name)')
        .ilike('cuil', `%${term}%`)
        .is('user_id', null)
        .limit(2);

      if (matches && matches.length === 1) {
        const target = matches[0];
        const { error: updErr } = await supabaseAdmin
          .from('employees')
          .update({ user_id: user.id })
          .eq('id', target.id)
          .is('user_id', null);

        if (!updErr) {
          return NextResponse.json({ linked: true, employee: target });
        }
      }
    }

    return NextResponse.json({ linked: false });
  } catch (err) {
    console.error('Error en /api/employee/sync:', err);
    return NextResponse.json({ linked: false }, { status: 500 });
  }
}
