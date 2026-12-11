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
    });
    expect(message.html).not.toMatch(/<a href|<img/);
    expect(message.html).toContain("0042");
  });
});
