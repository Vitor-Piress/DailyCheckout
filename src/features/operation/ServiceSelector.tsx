import type { ServiceType } from "../../api/types";
import { formatCurrency } from "../../lib/formatters";
import { ServiceIcon } from "./ServiceIcon";

export function ServiceSelector({
  services,
  onSelect,
  todayCounts,
}: {
  services: ServiceType[];
  onSelect: (service: ServiceType) => void;
  todayCounts?: Record<string, number>;
}) {
  return (
    <div
      aria-label="Serviços disponíveis"
      className="grid grid-cols-2 gap-3 sm:grid-cols-3"
    >
      {services.map((service) => {
        const hasCounts = todayCounts !== undefined;
        const todayCount = hasCounts ? (todayCounts[service.id] ?? 0) : 0;

        return (
          <button
            className="dc-service-btn group relative flex min-h-[7.75rem] flex-col justify-between overflow-hidden rounded-[0.95rem] border-2 border-[#dce5dd] bg-white p-3.5 text-left text-[#23372a] transition hover:border-[#4a7957] hover:bg-[#e8f2ea] focus-visible:outline-2 focus-visible:outline-[#2f6840] focus-visible:outline-offset-2 active:scale-[0.98] sm:min-h-[8.5rem] sm:p-4"
            key={service.id}
            onClick={() => onSelect(service)}
            type="button"
          >
            <div className="relative z-10 grid max-w-[74%] gap-1">
              <span className="text-[0.975rem] leading-tight font-extrabold tracking-[-0.01em] text-[#17211b] sm:text-[1.0625rem]">
                {service.name}
              </span>
              {hasCounts && (
                <span
                  className={`inline-flex w-fit items-center gap-1.5 text-xs font-bold tabular-nums ${
                    todayCount > 0 ? "text-[#2f6840]" : "text-[#617067]"
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                      todayCount > 0 ? "bg-[#2f6840]" : "bg-[#c8d6ca]"
                    }`}
                  />
                  <span>{todayCount} hoje</span>
                </span>
              )}
              {service.description && (
                <small className="text-xs font-medium text-[#617067]">
                  {service.description}
                </small>
              )}
            </div>

            <strong className="relative z-10 mt-2 text-base font-extrabold tracking-[-0.02em] tabular-nums text-[#2f6840] sm:text-lg">
              {formatCurrency(service.priceCents)}
            </strong>

            <span
              aria-hidden="true"
              className="pointer-events-none absolute -right-1.5 -bottom-1.5 transition-transform duration-150 group-hover:scale-105"
            >
              <ServiceIcon name={service.name} size={66} />
            </span>
          </button>
        );
      })}
    </div>
  );
}
