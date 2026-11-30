import { getRoleColorClass } from "../utils/schedule";
import { Icon } from "./Icon";

export function RoleTag({ roleName, isEssential = false }: { roleName: string; isEssential?: boolean }) {
  const cls = getRoleColorClass(roleName);
  return (
    <span className={`role-tag ${cls}`}>
      <span>{roleName}</span>
      {isEssential && (
        <>
          {" "}
          <Icon name="star" className="ui-icon-xs" />
        </>
      )}
    </span>
  );
}
