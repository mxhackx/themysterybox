import { describe, expect, it } from "vitest";
import { loginCodeMessage, receiptMessage } from "./mailer";

describe("e-mails", () => {
  it("met le code dans l'objet, le texte et la page", () => {
    const message = loginCodeMessage("ama@exemple.com", "123456");
    for (const part of [message.subject, message.text, message.html]) expect(part).toContain("123456");
  });

  it("neutralise le HTML saisi par le client", () => {
    const message = receiptMessage({
      email: "ama@exemple.com",
      firstName: "<a href=x>Ama</a>",
      deliveryDate: "2026-12-14",
      time: "18h00",
      address: '"><img src=x>',
      amount: 5000,
      quantity: 1,
      clue3At: "17h30",
      code: "0042",
      clue: null,
      url: "https://exemple.com/recu/abc",
    });
    // Le seul lien est celui du reçu : rien de saisi par le client n'en crée.
    expect(message.html.match(/<a href=[^>]*/g)).toEqual([expect.stringContaining("https://exemple.com/recu/abc")]);
    expect(message.html).not.toContain("<img");
    expect(message.text).toContain("https://exemple.com/recu/abc");
    expect(message.html).toContain("0042");
  });
});
