import type { UserReportSummary } from "../../api/types";
import { Panel } from "../ui/Panel";
import { formatCurrency } from "../../lib/formatters";
import { MoneyValue } from "../../ui/privacy";

function roleLabel(role: UserReportSummary["role"]): string {
  if (role === "admin") {
    return "Administrador";
  }
  if (role === "daily_operator") {
    return "Operador diário";
  }
  return "Não identificado";
}

export function UserReportGroups({ users }: { users: UserReportSummary[] }) {
  return (
    <Panel className="grid gap-4">
      <div>
        <p className="mb-1 text-xs font-bold uppercase tracking-[0.08em] text-[#4a7957]">
          Distribuição dos atendimentos
        </p>
        <h2 className="m-0 text-base">Atendimentos por usuário</h2>
      </div>
      {users.length === 0 ? (
        <p className="m-0 text-[#617067]">
          Nenhum atendimento encontrado para o período selecionado.
        </p>
      ) : (
        <div className="grid min-w-0 gap-4 sm:grid-cols-2">
          {users.map((user) => {
            const userTipsCents = user.tipsCents ?? 0;
            const userServicesCents =
              user.grossServicesCents ?? user.grossRevenueCents - userTipsCents;

            return (
              <article
                className="grid min-w-0 gap-3 rounded-xl border border-[#dce5dd] bg-white p-4"
                key={user.userId ?? "unknown-author"}
              >
                <div className="grid gap-1">
                  <h3 className="m-0 text-base">{user.userName}</h3>
                  <span className="text-xs font-bold uppercase tracking-[0.06em] text-[#617067]">
                    {roleLabel(user.role)}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg bg-[#f5f7f4] p-3">
                    <span className="block text-xs text-[#617067]">
                      Atendimentos
                    </span>
                    <strong className="text-lg text-[#2f6840]">
                      {user.serviceCount}
                    </strong>
                  </div>
                  <div className="min-w-0 rounded-lg bg-[#f5f7f4] p-3">
                    <span className="block text-xs text-[#617067]">
                      Receita bruta
                    </span>
                    <strong className="block min-w-0 break-words text-lg text-[#2f6840]">
                      <MoneyValue>{formatCurrency(user.grossRevenueCents)}</MoneyValue>
                    </strong>
                    {userTipsCents > 0 && (
                      <small className="mt-1 block text-xs text-[#617067]">
                        Serviços:{" "}
                        <MoneyValue>{formatCurrency(userServicesCents)}</MoneyValue>{" "}
                        · Gorjetas:{" "}
                        <strong className="text-[#2f6840]">
                          + <MoneyValue>{formatCurrency(userTipsCents)}</MoneyValue>
                        </strong>
                      </small>
                    )}
                  </div>
                  {user.role === "daily_operator" &&
                    typeof user.operatorShareCents === "number" &&
                    typeof user.adminShareCents === "number" && (
                      <>
                        <div className="min-w-0 rounded-lg bg-[#e8f2ea] p-3">
                          <span className="block text-xs text-[#4a7957]">
                            {userTipsCents > 0
                              ? "Operador (50% + gorjetas)"
                              : "Operador (50%)"}
                          </span>
                          <strong className="block min-w-0 break-words text-base text-[#2f6840]">
                            <MoneyValue>
                              {formatCurrency(user.operatorShareCents)}
                            </MoneyValue>
                          </strong>
                        </div>
                        <div className="min-w-0 rounded-lg bg-[#f5f7f4] p-3">
                          <span className="block text-xs text-[#617067]">
                            {userTipsCents > 0
                              ? "Barbearia / Admin (50% serv.)"
                              : "Barbearia / Admin (50%)"}
                          </span>
                          <strong className="block min-w-0 break-words text-base text-[#34443a]">
                            <MoneyValue>
                              {formatCurrency(user.adminShareCents)}
                            </MoneyValue>
                          </strong>
                        </div>
                      </>
                    )}
                  {Boolean(user.packCutsCount && user.packCutsCount > 0) && (
                    <div className="col-span-2 rounded-lg border border-[#c8d6ca] bg-[#e8f2ea] p-2.5 text-xs text-[#2f6840]">
                      <strong>
                        Cortes de Pacote: {user.packCutsCount}{" "}
                        {user.packCutsCount === 1 ? "corte" : "cortes"}
                      </strong>
                      <span className="block text-[#4a7957]">
                        Ref.:{" "}
                        <MoneyValue>
                          {formatCurrency(user.packCutsReferenceCents ?? 0)}
                        </MoneyValue>
                        {typeof user.packCommissionCents === "number" && (
                          <>
                            {" "}
                            · Comissão:{" "}
                            <MoneyValue>
                              {formatCurrency(user.packCommissionCents)}
                            </MoneyValue>
                          </>
                        )}
                      </span>
                    </div>
                  )}
                  {Boolean(
                    user.loyaltyCutsCount && user.loyaltyCutsCount > 0,
                  ) && (
                    <div className="col-span-2 rounded-lg border border-[#ead9a6] bg-[#fff9e8] p-2.5 text-xs text-[#805d12]">
                      <strong>
                        Cortes Fidelidade (Grátis): {user.loyaltyCutsCount}{" "}
                        {user.loyaltyCutsCount === 1 ? "corte" : "cortes"}
                      </strong>
                      <span className="block text-[#6e4f0e]">
                        Ref.:{" "}
                        <MoneyValue>
                          {formatCurrency(user.loyaltyCutsReferenceCents ?? 0)}
                        </MoneyValue>
                        {typeof user.loyaltyCommissionCents === "number" &&
                          user.loyaltyCommissionCents > 0 && (
                            <>
                              {" "}
                              · Comissão:{" "}
                              <MoneyValue>
                                {formatCurrency(user.loyaltyCommissionCents)}
                              </MoneyValue>
                            </>
                          )}
                      </span>
                    </div>
                  )}
                </div>
                {user.services.length > 0 ? (
                  <ul className="m-0 grid list-none gap-2 border-t border-[#e8eee9] pt-3">
                    {user.services.map((service) => (
                      <li
                        className="flex min-w-0 items-start justify-between gap-3"
                        key={service.serviceTypeId}
                      >
                        <span className="min-w-0">
                          <strong className="block break-words text-sm">
                            {service.serviceName}
                          </strong>
                          <small className="block text-xs text-[#617067]">
                            {service.quantity}{" "}
                            {service.quantity === 1
                              ? "atendimento"
                              : "atendimentos"}
                            {user.role === "daily_operator" &&
                              typeof service.operatorShareCents === "number" && (
                                <>
                                  {" "}
                                  · 50% op.:{" "}
                                  <MoneyValue>
                                    {formatCurrency(service.operatorShareCents)}
                                  </MoneyValue>
                                </>
                              )}
                          </small>
                        </span>
                        <b className="shrink-0 text-sm text-[#2f6840]">
                          <MoneyValue>
                            {formatCurrency(service.totalCents)}
                          </MoneyValue>
                        </b>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="m-0 border-t border-[#e8eee9] pt-3 text-sm text-[#617067]">
                    Nenhum serviço registrado para este usuário.
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </Panel>
  );
}
