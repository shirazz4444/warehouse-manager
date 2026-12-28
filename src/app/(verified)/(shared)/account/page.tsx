import Card from "@/components/ui/Card";
import DefinitionList from "@/components/ui/DefinitionList";
import ChangePasswordForm from "@/components/account/ChangePasswordForm";
import { ROLES, ROLE_LABELS } from "@/lib/roleLabels";
import { getCurrentUser, requireRole } from "@/services/authService";

export default async function AccountPage() {
  await requireRole(...ROLES);
  const user = await getCurrentUser();

  return (
    <div className="content">
      <h1 className="text-2xl font-semibold">My Account</h1>

      <Card title="Account Details">
        <DefinitionList
          items={[
            { label: "Name", value: user.fullName },
            { label: "Email", value: user.email },
            { label: "Role", value: ROLE_LABELS[user.role] },
          ]}
        />
      </Card>

      <Card title="Change Password">
        <ChangePasswordForm />
      </Card>
    </div>
  );
}
