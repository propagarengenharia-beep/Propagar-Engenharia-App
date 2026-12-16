import Link from "next/link";
import NovaAssist from "./NovaAssist";

export default function Nova() {
  return (
    <main className="wrap">
      <Link href="/assistencia" className="voltar"><span aria-hidden>‹</span> Assistência técnica</Link>
      <h2>Nova assistência</h2>
      <NovaAssist />
    </main>
  );
}
