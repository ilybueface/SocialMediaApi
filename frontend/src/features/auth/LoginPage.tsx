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
import { loginSchema, type LoginValues } from "./schemas";

export function LoginPage() {
  const { login } = useAuth();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({ resolver: zodResolver(loginSchema) });

  const onSubmit = handleSubmit(async (values) => {
    try {
      await login(values.username, values.password);
    } catch (error) {
      applyServerErrors(error, setError, ["username", "password"]);
    }
  });

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to catch up with your feed."
      footer={
        <>
          New here?{" "}
          <Link to="/register" className="text-accent font-semibold hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <FormAlert message={errors.root?.server?.message} />
        <FormField label="Username" error={errors.username?.message}>
          <Input autoComplete="username" autoFocus {...register("username")} />
        </FormField>
        <FormField label="Password" error={errors.password?.message}>
          <Input
            type="password"
            autoComplete="current-password"
            {...register("password")}
          />
        </FormField>
        <Button type="submit" size="lg" loading={isSubmitting} className="mt-2">
          Sign in
        </Button>
      </form>
    </AuthLayout>
  );
}
