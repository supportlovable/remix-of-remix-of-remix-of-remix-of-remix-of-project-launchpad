import { createFileRoute, redirect } from "@tanstack/react-router";

/** Earlier address of Luganda VJ titles; kept so shared and indexed links still open. */
export const Route = createFileRoute("/luganda/narabox/$kind/$id")({
  beforeLoad: ({ params }) => {
    throw redirect({ to: "/luganda/vj/$kind/$id", params, statusCode: 301 });
  },
});
