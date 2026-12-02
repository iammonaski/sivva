import { Fragment, type ReactNode } from "react";

type RenderCitation = (sourceId: string) => ReactNode;

// Render study text without interpreting model-generated HTML or remote links.
function InlineText({ text, renderCitation }: { text: string; renderCitation?: RenderCitation }) {
  const pattern = renderCitation
    ? /(\*\*[^*]+\*\*|`[^`]+`|\[S\d+(?:\s*,\s*S\d+)*\])/g
    : /(\*\*[^*]+\*\*|`[^`]+`)/g;
  return text.split(pattern).map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**"))
      return <strong key={index}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("`") && part.endsWith("`"))
      return (
        <code key={index} className="rounded bg-muted px-1 text-sm">
          {part.slice(1, -1)}
        </code>
      );
    if (renderCitation && /^\[S\d+(?:\s*,\s*S\d+)*\]$/.test(part)) {
      const ids = part
        .slice(1, -1)
        .split(",")
        .map((id) => id.trim());
      return (
        <Fragment key={index}>
          {ids.map((id, i) => (
            <Fragment key={`${id}-${i}`}>{renderCitation(id)}</Fragment>
          ))}
        </Fragment>
      );
    }
    return <Fragment key={index}>{part}</Fragment>;
  });
}

export function StudyText({
  text,
  renderCitation,
}: {
  text: string;
  renderCitation?: RenderCitation;
}) {
  return (
    <div className="max-w-prose space-y-4 text-sm leading-7 break-words text-foreground">
      {text.split(/\n\s*\n/).map((block, index) => {
        const lines = block.split("\n");
        if (lines.every((line) => /^\s*[-*]\s+/.test(line))) {
          return (
            <ul key={index} className="list-disc space-y-1 pl-5">
              {lines.map((line, i) => (
                <li key={i}>
                  <InlineText
                    text={line.replace(/^\s*[-*]\s+/, "")}
                    renderCitation={renderCitation}
                  />
                </li>
              ))}
            </ul>
          );
        }
        if (lines.every((line) => /^\s*\d+\.\s+/.test(line))) {
          return (
            <ol key={index} className="list-decimal space-y-1 pl-5">
              {lines.map((line, i) => (
                <li key={i}>
                  <InlineText
                    text={line.replace(/^\s*\d+\.\s+/, "")}
                    renderCitation={renderCitation}
                  />
                </li>
              ))}
            </ol>
          );
        }
        return (
          <div key={index}>
            {lines.map((line, i) =>
              /^#{1,6}\s+/.test(line) ? (
                <h3 key={i} className="mb-2 text-lg font-medium">
                  <InlineText
                    text={line.replace(/^#{1,6}\s+/, "")}
                    renderCitation={renderCitation}
                  />
                </h3>
              ) : (
                <p key={i}>
                  <InlineText text={line} renderCitation={renderCitation} />
                </p>
              ),
            )}
          </div>
        );
      })}
    </div>
  );
}
