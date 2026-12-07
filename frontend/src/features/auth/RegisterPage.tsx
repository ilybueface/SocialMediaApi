import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link } from "react-router";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { applyServerErrors } from "@/utils/applyServerErrors";
import { AuthLayout } from "./AuthLayout";
import { FormAlert } from "@/components/ui/FormAlert";
import { useAuth } from "./authContext";
import { registerSchema, type RegisterValues } from "./schemas";

export function RegisterPage() {
  const { register: signUp } = useAuth();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({ resolver: zodResolver(registerSchema) });

  const onSubmit = handleSubmit(async (values) => {
    try {
      await signUp(values.username, values.password);
    } catch (error) {
      applyServerErrors(error, setError, ["username", "password"]);
    }
  });

  return (
    <AuthLayout
      title="Create your account"
      subtitle="It takes less than a minute."
      footer={
        <>
          Already have an account?{" "}
          <Link to="/login" className="text-accent font-semibold hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <FormAlert message={errors.root?.server?.message} />
        <FormField label="Username" error={errors.username?.message}>
          <Input autoComplete="username" autoFocus {...register("username")} />
        </FormField>
        <FormField
          label="Password"
          error={errors.password?.message}
          hint="At least 8 characters, not too common."
        >
          <Input type="password" autoComplete="new-password" {...register("password")} />
        </FormField>
        <FormField label="Confirm password" error={errors.confirmPassword?.message}>
          <Input
            type="password"
            autoComplete="new-password"
            {...register("confirmPassword")}
          />
        </FormField>
        <Button type="submit" size="lg" loading={isSubmitting} className="mt-2">
          Create account
        </Button>
      </form>
    </AuthLayout>
  );
}
