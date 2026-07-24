import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/upgrade")({
  beforeLoad: async () => {
    throw redirect({ to: "/pricing" });
  },
});
