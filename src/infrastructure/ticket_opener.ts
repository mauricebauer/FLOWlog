import {
  BrowserUnavailableError,
  type TicketOpener,
} from "../application/ports.ts";

// Starts the default browser without a shell, so the URL is passed as one argument.
export class RundllTicketOpener implements TicketOpener {
  async open(url: string): Promise<void> {
    let succeeded: boolean;
    try {
      const output = await new Deno.Command("rundll32.exe", {
        args: ["url.dll,FileProtocolHandler", url],
      }).output();
      succeeded = output.success;
    } catch {
      succeeded = false;
    }
    if (!succeeded) {
      throw new BrowserUnavailableError(
        "The default browser could not be opened",
      );
    }
  }
}
