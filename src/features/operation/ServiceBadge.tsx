import type { ServiceType } from "../../api/types";
import { Badge } from "../../components/ui/Badge";
import { formatCurrency } from "../../lib/formatters";
import { ServiceIcon } from "./ServiceIcon";

export function ServiceBadge({ service }: { service: ServiceType }) {
  return (
    <Badge>
      <ServiceIcon className="shrink-0" name={service.name} size={28} />
      <span>{service.name}</span>
      <strong className="ml-auto text-[#2f6840]">
        {formatCurrency(service.priceCents)}
      </strong>
    </Badge>
  );
}
