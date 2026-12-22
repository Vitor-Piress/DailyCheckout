export type ServiceIconKey =
  | "barba"
  | "cabelo-barba"
  | "corte-infantil"
  | "corte-masculino"
  | "maquina-barba"
  | "sobrancelha";

const serviceIconEntries: Array<[string, ServiceIconKey]> = [
  ["barba", "barba"],
  ["cabelo e barba", "cabelo-barba"],
  ["corte infantil", "corte-infantil"],
  ["corte masculino", "corte-masculino"],
  ["maquina barba", "maquina-barba"],
  ["máquina barba", "maquina-barba"],
  ["sobrancelha navalhada", "sobrancelha"],
];

const serviceIcons = new Map<string, ServiceIconKey>(serviceIconEntries);

export function getServiceIconKey(serviceName: string): ServiceIconKey | null {
  return (
    serviceIcons.get(serviceName.trim().toLocaleLowerCase("pt-BR")) ?? null
  );
}
