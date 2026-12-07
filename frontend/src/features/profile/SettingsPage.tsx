import { useState, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { errorMessage } from "@/api/errors";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FormAlert } from "@/components/ui/FormAlert";
import { FormField } from "@/components/ui/FormField";
import { Input, Textarea } from "@/components/ui/Input";
import { useToast } from "@/components/toast/toastContext";
import { useCurrentUser } from "@/features/auth/authContext";
import { applyServerErrors } from "@/utils/applyServerErrors";
import { useUpdateProfile } from "./hooks";
import {
  passwordSchema,
  profileSchema,
  type PasswordValues,
  type ProfileValues,
} from "./schemas";

export function SettingsPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
      <AvatarSection />
      <ProfileSection />
      <PasswordSection />
    </div>
  );
}

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <Card className="p-5 sm:p-6">
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="text-muted mt-1 mb-5 text-sm">{description}</p>
      {children}
    </Card>
  );
}

function AvatarSection() {
  const me = useCurrentUser();
  const update = useUpdateProfile(me.id);
  const toast = useToast();
  const [preview, setPreview] = useState<string | null>(null);

  return (
    <Section
      title="Profile photo"
      description="JPG, PNG or GIF. Square images look best."
    >
      <div className="flex items-center gap-5">
        <Avatar src={preview ?? me.avatar} name={me.username} size="lg" />
        <label className="relative">
          <span className="sr-only">Upload a new profile photo</span>
          <input
            type="file"
            accept="image/*"
            className="peer sr-only"
            disabled={update.isPending}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (!file) return;
              const url = URL.createObjectURL(file);
              setPreview(url);
              const data = new FormData();
              data.append("avatar", file);
              update.mutate(data, {
                onSuccess: () => toast({ tone: "success", message: "Photo updated" }),
                onError: (error) =>
                  toast({ tone: "error", message: errorMessage(error) }),
                onSettled: () => {
                  URL.revokeObjectURL(url);
                  setPreview(null);
                },
              });
            }}
          />
          <span
            aria-hidden="true"
            className="border-border peer-focus-visible:ring-accent hover:bg-surface-2 inline-flex h-10 cursor-pointer items-center rounded-full border px-4 text-sm font-semibold transition peer-focus-visible:ring-2"
          >
            {update.isPending ? "Uploading…" : "Upload new photo"}
          </span>
        </label>
      </div>
    </Section>
  );
}

function ProfileSection() {
  const me = useCurrentUser();
  const update = useUpdateProfile(me.id);
  const toast = useToast();
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isDirty },
  } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      first_name: me.first_name ?? "",
      last_name: me.last_name ?? "",
      bio: me.bio ?? "",
      birth_date: me.birth_date ?? "",
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    try {
      await update.mutateAsync({ ...values, birth_date: values.birth_date || null });
      reset(values);
      toast({ tone: "success", message: "Profile saved" });
    } catch (error) {
      applyServerErrors(error, setError, [
        "first_name",
        "last_name",
        "bio",
        "birth_date",
      ]);
    }
  });

  return (
    <Section
      title="Public profile"
      description="This is what other people see on your page."
    >
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <FormAlert message={errors.root?.server?.message} />
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="First name" error={errors.first_name?.message}>
            <Input autoComplete="given-name" {...register("first_name")} />
          </FormField>
          <FormField label="Last name" error={errors.last_name?.message}>
            <Input autoComplete="family-name" {...register("last_name")} />
          </FormField>
        </div>
        <FormField label="Bio" error={errors.bio?.message}>
          <Textarea
            rows={4}
            placeholder="Tell people a bit about yourself"
            {...register("bio")}
          />
        </FormField>
        <FormField label="Birth date" error={errors.birth_date?.message}>
          <Input type="date" autoComplete="bday" {...register("birth_date")} />
        </FormField>
        <Button
          type="submit"
          loading={update.isPending}
          disabled={!isDirty}
          className="self-end"
        >
          Save changes
        </Button>
      </form>
    </Section>
  );
}

function PasswordSection() {
  const me = useCurrentUser();
  const update = useUpdateProfile(me.id);
  const toast = useToast();
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors },
  } = useForm<PasswordValues>({ resolver: zodResolver(passwordSchema) });

  const onSubmit = handleSubmit(async ({ password }) => {
    try {
      await update.mutateAsync({ password });
      reset({ password: "", confirmPassword: "" });
      toast({ tone: "success", message: "Password changed" });
    } catch (error) {
      applyServerErrors(error, setError, ["password"]);
    }
  });

  return (
    <Section
      title="Password"
      description="Use at least 8 characters that aren't easy to guess."
    >
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <input type="text" autoComplete="username" value={me.username} readOnly hidden />
        <FormAlert message={errors.root?.server?.message} />
        <FormField label="New password" error={errors.password?.message}>
          <Input type="password" autoComplete="new-password" {...register("password")} />
        </FormField>
        <FormField label="Confirm new password" error={errors.confirmPassword?.message}>
          <Input
            type="password"
            autoComplete="new-password"
            {...register("confirmPassword")}
          />
        </FormField>
        <Button
          type="submit"
          variant="outline"
          loading={update.isPending}
          className="self-end"
        >
          Change password
        </Button>
      </form>
    </Section>
  );
}
