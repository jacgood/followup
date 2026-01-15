// Clerk authentication configuration for Convex
// Update the domain after creating your Clerk application

export default {
  providers: [
    {
      // Get this from your Clerk Dashboard > JWT Templates > Convex
      // Format: https://your-instance.clerk.accounts.dev
      domain: process.env.CLERK_ISSUER_URL || "https://your-clerk-instance.clerk.accounts.dev",
      applicationID: "convex",
    },
  ],
};
