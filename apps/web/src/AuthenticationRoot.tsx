import { ClerkProvider, Show, SignIn, useAuth, useClerk } from "@clerk/react";
import { useEffect, useState } from "react";
import { App } from "./App";
import { setAuthenticationFailureHandler } from "./api";
import { authenticationMode, getClerkPublishableKey } from "./environment";

function HostedApplication() {
  const clerk = useClerk();
  const { userId } = useAuth();
  const [accessDenied, setAccessDenied] = useState(false);
  const [handlerReady, setHandlerReady] = useState(false);

  useEffect(() => {
    const clearHandler = setAuthenticationFailureHandler((status) => {
      if (status === 401) void clerk.signOut();
      if (status === 403) setAccessDenied(true);
    });
    setHandlerReady(true);
    return clearHandler;
  }, [clerk]);

  useEffect(() => {
    if (userId !== undefined) setAccessDenied(false);
  }, [userId]);

  const signOutButton = (
    <button
      className="text-sm font-semibold text-sky-300 hover:text-sky-200"
      type="button"
      onClick={() => void clerk.signOut()}
    >
      Sign out
    </button>
  );

  return (
    <>
      <Show when="signed-out">
        <main className="flex min-h-screen items-center justify-center bg-slate-950 px-5 py-10">
          <SignIn routing="hash" />
        </main>
      </Show>
      <Show when="signed-in">
        {accessDenied ? (
          <main className="flex min-h-screen items-center justify-center bg-slate-950 px-5 text-slate-100">
            <section className="max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center">
              <h1 className="text-2xl font-semibold">Access unavailable</h1>
              <p className="mt-3 text-slate-300">
                This account is not approved for the private preview or has been
                disabled.
              </p>
              <div className="mt-6">{signOutButton}</div>
            </section>
          </main>
        ) : handlerReady ? (
          <App accountControl={signOutButton} />
        ) : null}
      </Show>
    </>
  );
}

export function AuthenticationRoot() {
  if (authenticationMode === "development") return <App />;

  return (
    <ClerkProvider publishableKey={getClerkPublishableKey()}>
      <HostedApplication />
    </ClerkProvider>
  );
}
