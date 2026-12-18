import { Metadata } from "next";
import Link from "next/link";
import { Container } from "@/components/layout";
import { WeightRampTitle } from "@/components/WeightRampTitle";
import { EchoChat, EchoExamples } from "@/components/echo";
import { getEchoExamples } from "@/lib/echo/examples";

export const metadata: Metadata = {
  title: "Chat with Echo",
  description:
    "Chat with Echo, a 1.4-billion-parameter language model Joe trained from scratch for about $69 with nanochat, then fine-tuned on a written constitution and his own voice.",
};

const PROJECT_PAGE = "/projects/how-many-rs-in-strawberry-training-echo-my-own-llm";
const POST_TRAINING_PAGE = "/projects/post-training-echo-my-own-llm";

export default function EchoPage() {
  const examples = getEchoExamples();

  return (
    <Container>
      <div className="mb-8">
        <WeightRampTitle as="h1" className="text-3xl tracking-tight sm:text-4xl" text="Chat with Echo" />
        <p className="mt-2 text-muted">
          Echo is a small language model I trained from scratch for about $69, then taught to chat
          in my voice. <Link href={PROJECT_PAGE} className="text-accent hover:underline">How I made her</Link>, and{" "}
          <Link href={POST_TRAINING_PAGE} className="text-accent hover:underline">
            how I post-trained her and put her online
          </Link>
          .
        </p>
      </div>

      <div className="mb-6 space-y-2 rounded-lg border border-border bg-card p-4 text-sm text-muted">
        <p>
          <strong className="text-foreground">She can make things up.</strong> Echo is a tiny model, hundreds
          of times smaller than the big new chatbots. She gets facts, sums, and names wrong, and says
          them with total confidence. Don&apos;t believe anything she tells you. :)
        </p>
        <p>
          <strong className="text-foreground">She may be slow</strong> as she answers one person at a time.
        </p>
        <p>
          Each message is checked by a separate AI model before it reaches her, and harmful requests get
          a polite no. Conversations aren&apos;t stored.
        </p>
      </div>

      <EchoChat />

      <EchoExamples examples={examples} />
    </Container>
  );
}
