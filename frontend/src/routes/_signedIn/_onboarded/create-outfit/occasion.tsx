import { createFileRoute } from "@tanstack/react-router";

import { CreateOutfitFlow } from "@/features/outfits/create-outfit/create-outfit-flow";
import { Box } from "@/design-system";
import styles from "@/features/outfits/create-outfit/occasion-flow.module.css";

export const Route = createFileRoute("/_signedIn/_onboarded/create-outfit/occasion")({
  component: OccasionPage,
});

function OccasionPage() {
  return (
    <Box className={styles.flow}>
      <CreateOutfitFlow />
    </Box>
  );
}
