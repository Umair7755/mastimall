/**
 * Line icons for the app, drawn with Phosphor (the same family as components/icons.js and the website).
 * They keep the names the screens already used. "duotone" for pictures, "bold" for small glyphs;
 * fill={colour} turns an icon solid in that colour (stars, saved hearts).
 */
import { ArrowLeftIcon } from "phosphor-react-native/src/icons/ArrowLeft";
import { ArrowRightIcon } from "phosphor-react-native/src/icons/ArrowRight";
import { CaretDownIcon } from "phosphor-react-native/src/icons/CaretDown";
import { CaretRightIcon } from "phosphor-react-native/src/icons/CaretRight";
import { CaretUpIcon } from "phosphor-react-native/src/icons/CaretUp";
import { CheckIcon } from "phosphor-react-native/src/icons/Check";
import { DeviceMobileIcon } from "phosphor-react-native/src/icons/DeviceMobile";
import { HeartIcon } from "phosphor-react-native/src/icons/Heart";
import { LightningIcon } from "phosphor-react-native/src/icons/Lightning";
import { MagnifyingGlassIcon } from "phosphor-react-native/src/icons/MagnifyingGlass";
import { MinusIcon } from "phosphor-react-native/src/icons/Minus";
import { MoonIcon } from "phosphor-react-native/src/icons/Moon";
import { PercentIcon } from "phosphor-react-native/src/icons/Percent";
import { PlusIcon } from "phosphor-react-native/src/icons/Plus";
import { ShoppingCartIcon } from "phosphor-react-native/src/icons/ShoppingCart";
import { SparkleIcon } from "phosphor-react-native/src/icons/Sparkle";
import { StarIcon } from "phosphor-react-native/src/icons/Star";
import { SunIcon } from "phosphor-react-native/src/icons/Sun";
import { XIcon } from "phosphor-react-native/src/icons/X";

function make(Phosphor, glyph, name) {
  function Icon({ size = 24, color, strokeWidth, fill, weight, ...rest }) {
    void strokeWidth;
    const solid = Boolean(fill) && fill !== "none" && fill !== "transparent";
    return <Phosphor {...rest} size={size} color={solid ? fill : color} weight={weight || (solid ? "fill" : glyph ? "bold" : "duotone")} />;
  }
  Icon.displayName = name;
  return Icon;
}

export const ArrowLeft = make(ArrowLeftIcon, true, "ArrowLeft");
export const ArrowRight = make(ArrowRightIcon, true, "ArrowRight");
export const Check = make(CheckIcon, true, "Check");
export const ChevronDown = make(CaretDownIcon, true, "ChevronDown");
export const ChevronRight = make(CaretRightIcon, true, "ChevronRight");
export const ChevronUp = make(CaretUpIcon, true, "ChevronUp");
export const Heart = make(HeartIcon, false, "Heart");
export const Minus = make(MinusIcon, true, "Minus");
export const Moon = make(MoonIcon, false, "Moon");
export const Percent = make(PercentIcon, true, "Percent");
export const Plus = make(PlusIcon, true, "Plus");
export const Search = make(MagnifyingGlassIcon, false, "Search");
export const ShoppingCart = make(ShoppingCartIcon, false, "ShoppingCart");
export const Smartphone = make(DeviceMobileIcon, false, "Smartphone");
export const Sparkle = make(SparkleIcon, false, "Sparkle");
export const Sparkles = make(SparkleIcon, false, "Sparkles");
export const Star = make(StarIcon, false, "Star");
export const Sun = make(SunIcon, false, "Sun");
export const X = make(XIcon, true, "X");
export const Zap = make(LightningIcon, false, "Zap");
