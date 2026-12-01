import { RegistroForm } from './registro-form';

export const metadata = { title: 'Registro · Chugi' };

export default function RegistroPage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center p-8">
      <RegistroForm />
    </main>
  );
}
