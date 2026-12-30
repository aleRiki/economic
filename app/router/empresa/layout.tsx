import { MarcoEmpresa } from "@/components/empresa/marco";

export default function EmpresaLayout({ children }: { children: React.ReactNode }) {
  return <MarcoEmpresa>{children}</MarcoEmpresa>;
}
