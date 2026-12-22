import { View } from "react-native";
import { FindTiles } from "./FindTiles";
import { OurStory, PlayPromo, ReviewStrip, StoreFooterLinks } from "./StoreSections";
import { SectionHeader } from "../ui";

/** Website home sections the app was missing: who/budget finder, Play & Earn, reviews, our story, footer links. */
export function HomeExtras() {
  return (
    <View>
      <View style={{ marginTop: 28 }}>
        <SectionHeader title="Find the perfect gift" />
        <FindTiles groups={["audience", "budget"]} />
      </View>
      <View style={{ marginTop: 28 }}>
        <PlayPromo />
      </View>
      <View style={{ marginTop: 28 }}>
        <ReviewStrip />
      </View>
      <View style={{ marginTop: 28 }}>
        <OurStory />
      </View>
      <View style={{ marginTop: 24 }}>
        <StoreFooterLinks />
      </View>
    </View>
  );
}
