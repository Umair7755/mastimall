// Order number + checkout phone → the order screen (same check as the website's /track form).
import { useState } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import { iconFor } from "../icons";
import { ActionButton, Field } from "./kit";
import { isPkMobile, normalizePhone } from "../../lib/account";

// Phosphor icons (duotone) with lucide-style props.
const Search = iconFor("search");

export function TrackForm({ initialNumber = "", initialPhone = "", replace = false }) {
  const [number, setNumber] = useState(String(initialNumber || ""));
  const [phone, setPhone] = useState(String(initialPhone || ""));
  const [numberError, setNumberError] = useState("");
  const [phoneError, setPhoneError] = useState("");

  function submit() {
    setNumberError("");
    setPhoneError("");
    if (!number.trim()) {
      setNumberError("Enter the order number from your confirmation.");
      return;
    }
    if (!isPkMobile(phone)) {
      setPhoneError("Phone number should look like 03XX-XXXXXXX.");
      return;
    }
    const target = { pathname: "/order/[orderNumber]", params: { orderNumber: number.trim(), phone: normalizePhone(phone) } };
    if (replace) router.replace(target);
    else router.push(target);
  }

  return (
    <View style={{ gap: 14 }}>
      <Field
        label="Order number"
        value={number}
        onChangeText={setNumber}
        error={numberError}
        placeholder="MM-240001"
        autoCapitalize="characters"
        autoCorrect={false}
        returnKeyType="next"
      />
      <Field
        label="Phone"
        value={phone}
        onChangeText={setPhone}
        error={phoneError}
        hint="Use the same phone number from checkout."
        placeholder="03XX-XXXXXXX"
        keyboardType="phone-pad"
        textContentType="telephoneNumber"
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      <ActionButton label="Track my order" icon={Search} onPress={submit} />
    </View>
  );
}
