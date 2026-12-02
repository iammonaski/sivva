"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { GoogleLogo, CircleNotch } from "@phosphor-icons/react";
import { signUp, signIn } from "@/lib/auth/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/shared/password-input";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [isLoading, setIsLoading] = React.useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }

    setIsLoading(true);

    try {
      const res = await signUp.email({ name, email, password });

      if (res.error) {
        setError(res.error.message || "Unable to create your account. Please try again.");
        setIsLoading(false);
      } else {
        router.push("/dashboard");
        router.refresh();
      }
    } catch {
      setError("Unable to create your account. Please try again.");
      setIsLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setIsGoogleLoading(true);
    try {
      const res = await signIn.social({
        provider: "google",
        callbackURL: "/dashboard",
      });
      if (res.error) {
        setError(res.error.message || "Unable to sign in with Google. Please try again.");
        setIsGoogleLoading(false);
      }
    } catch {
      setError("Unable to sign in with Google. Please try again.");
      setIsGoogleLoading(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="space-y-1 text-center">
        <h1 className="text-xl leading-7 font-semibold tracking-tight text-foreground">
          Create your Sivva account
        </h1>
        <p className="text-sm leading-5 text-muted-foreground">
          Keep your notes and study guides in one place.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-md border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {error}
        </div>
      )}

      <Button
        type="button"
        variant="outline"
        className="w-full gap-2.5"
        onClick={handleGoogleSignIn}
        disabled={isGoogleLoading || isLoading}
        aria-busy={isGoogleLoading}
      >
        {isGoogleLoading ? (
          <CircleNotch aria-hidden="true" className="animate-spin motion-reduce:animate-none" />
        ) : (
          <GoogleLogo aria-hidden="true" weight="bold" />
        )}
        Continue with Google
      </Button>

      <div className="flex items-center gap-4">
        <div aria-hidden="true" className="h-px flex-1 bg-border" />
        <span className="shrink-0 text-xs text-muted-foreground">or sign up with email</span>
        <div aria-hidden="true" className="h-px flex-1 bg-border" />
      </div>

      <form onSubmit={handleSubmit} className="space-y-3" aria-busy={isLoading}>
        <div className="space-y-1.5">
          <label htmlFor="name" className="block text-sm font-medium text-foreground">
            Full name
          </label>
          <Input
            id="name"
            name="name"
            type="text"
            autoComplete="name"
            placeholder="Your full name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="h-11 text-base shadow-none sm:h-10 sm:text-sm"
            required
            disabled={isLoading || isGoogleLoading}
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="email" className="block text-sm font-medium text-foreground">
            Email address
          </label>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-11 text-base shadow-none sm:h-10 sm:text-sm"
            required
            disabled={isLoading || isGoogleLoading}
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="password" className="block text-sm font-medium text-foreground">
            Password
          </label>
          <PasswordInput
            id="password"
            name="password"
            autoComplete="new-password"
            aria-describedby="password-hint"
            placeholder="Create a password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="h-11 text-base shadow-none sm:h-10 sm:text-sm"
            minLength={8}
            required
            disabled={isLoading || isGoogleLoading}
          />
          <p id="password-hint" className="text-xs leading-4 text-muted-foreground">
            Use at least 8 characters.
          </p>
        </div>

        <Button type="submit" className="w-full" disabled={isLoading || isGoogleLoading}>
          {isLoading && (
            <CircleNotch aria-hidden="true" className="animate-spin motion-reduce:animate-none" />
          )}
          Create account
        </Button>
      </form>

      <p className="text-center text-sm leading-5 text-muted-foreground">
        Already have an account?{" "}
        <Link
          href="/login"
          className="rounded-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}
