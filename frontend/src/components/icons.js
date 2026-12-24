/**
 * Site-wide icons: Phosphor (MIT), the same family the mobile app uses.
 * Exported under the names the code already used, so every page shares one premium style:
 * "duotone" (a line plus a soft filled layer) for pictures, "bold" for small glyphs like arrows and ticks.
 * Props: size (default 24), className, color, weight (overrides), fill="currentColor" → solid.
 * Works in server and client components (the SSR build of Phosphor needs no context).
 */
import {
  AddressBook as PAddressBook,
  Armchair as PArmchair,
  ArrowCounterClockwise as PArrowCounterClockwise,
  ArrowDown as PArrowDown,
  ArrowDownLeft as PArrowDownLeft,
  ArrowFatUp as PArrowFatUp,
  ArrowLeft as PArrowLeft,
  ArrowRight as PArrowRight,
  ArrowSquareOut as PArrowSquareOut,
  ArrowUUpLeft as PArrowUUpLeft,
  ArrowUpRight as PArrowUpRight,
  ArrowsClockwise as PArrowsClockwise,
  ArrowsCounterClockwise as PArrowsCounterClockwise,
  ArrowsLeftRight as PArrowsLeftRight,
  Baby as PBaby,
  Bicycle as PBicycle,
  BookOpen as PBookOpen,
  BoxArrowDown as PBoxArrowDown,
  Broadcast as PBroadcast,
  Cake as PCake,
  Calculator as PCalculator,
  CalendarBlank as PCalendarBlank,
  CalendarDots as PCalendarDots,
  Camera as PCamera,
  Car as PCar,
  CaretDoubleLeft as PCaretDoubleLeft,
  CaretDoubleRight as PCaretDoubleRight,
  CaretDown as PCaretDown,
  CaretLeft as PCaretLeft,
  CaretRight as PCaretRight,
  CaretUp as PCaretUp,
  ChatCenteredDots as PChatCenteredDots,
  ChatCenteredText as PChatCenteredText,
  ChatCircle as PChatCircle,
  ChatCircleDots as PChatCircleDots,
  Check as PCheck,
  CheckCircle as PCheckCircle,
  CheckSquare as PCheckSquare,
  Checks as PChecks,
  CircleNotch as PCircleNotch,
  Clock as PClock,
  ClockCounterClockwise as PClockCounterClockwise,
  Coins as PCoins,
  Confetti as PConfetti,
  Copy as PCopy,
  Couch as PCouch,
  CreditCard as PCreditCard,
  Crown as PCrown,
  CursorClick as PCursorClick,
  DeviceMobile as PDeviceMobile,
  DotsSixVertical as PDotsSixVertical,
  DownloadSimple as PDownloadSimple,
  EnvelopeSimple as PEnvelopeSimple,
  Eye as PEye,
  EyeSlash as PEyeSlash,
  Factory as PFactory,
  FileText as PFileText,
  Fire as PFire,
  FloppyDisk as PFloppyDisk,
  Flower as PFlower,
  ForkKnife as PForkKnife,
  FrameCorners as PFrameCorners,
  GameController as PGameController,
  Gear as PGear,
  GearSix as PGearSix,
  Gift as PGift,
  Globe as PGlobe,
  GridFour as PGridFour,
  Hand as PHand,
  Handshake as PHandshake,
  Heart as PHeart,
  House as PHouse,
  Image as PImage,
  ImageSquare as PImageSquare,
  Images as PImages,
  Info as PInfo,
  Lamp as PLamp,
  Laptop as PLaptop,
  Layout as PLayout,
  Lightning as PLightning,
  List as PList,
  Lock as PLock,
  MagnifyingGlass as PMagnifyingGlass,
  MapPin as PMapPin,
  Medal as PMedal,
  Megaphone as PMegaphone,
  Minus as PMinus,
  Money as PMoney,
  Moon as PMoon,
  NavigationArrow as PNavigationArrow,
  Package as PPackage,
  PaperPlaneRight as PPaperPlaneRight,
  Pause as PPause,
  PencilSimple as PPencilSimple,
  Percent as PPercent,
  Phone as PPhone,
  Play as PPlay,
  Plus as PPlus,
  Prohibit as PProhibit,
  PuzzlePiece as PPuzzlePiece,
  Quotes as PQuotes,
  RocketLaunch as PRocketLaunch,
  SealCheck as PSealCheck,
  SealPercent as PSealPercent,
  Shapes as PShapes,
  ShieldCheck as PShieldCheck,
  ShieldSlash as PShieldSlash,
  ShoppingBag as PShoppingBag,
  ShoppingCart as PShoppingCart,
  SignIn as PSignIn,
  SignOut as PSignOut,
  SkipForward as PSkipForward,
  SlidersHorizontal as PSlidersHorizontal,
  Slideshow as PSlideshow,
  Sparkle as PSparkle,
  SpeakerHigh as PSpeakerHigh,
  SpeakerSlash as PSpeakerSlash,
  Square as PSquare,
  SquaresFour as PSquaresFour,
  Star as PStar,
  Storefront as PStorefront,
  Sun as PSun,
  Tag as PTag,
  ThumbsUp as PThumbsUp,
  Trash as PTrash,
  Tray as PTray,
  Tree as PTree,
  TreeStructure as PTreeStructure,
  TrendDown as PTrendDown,
  Trophy as PTrophy,
  Truck as PTruck,
  User as PUser,
  UserCheck as PUserCheck,
  Users as PUsers,
  VideoCamera as PVideoCamera,
  Wallet as PWallet,
  Warning as PWarning,
  WarningCircle as PWarningCircle,
  X as PX,
  XCircle as PXCircle,
} from "@phosphor-icons/react/dist/ssr";

function make(Phosphor, glyph, name) {
  function Icon({ size = 24, strokeWidth, absoluteStrokeWidth, fill, weight, ...rest }) {
    void strokeWidth;
    void absoluteStrokeWidth;
    const solid = Boolean(fill) && fill !== "none" && fill !== "transparent";
    const color = solid && fill !== "currentColor" ? fill : rest.color;
    return <Phosphor {...rest} size={size} color={color} weight={weight || (solid ? "fill" : glyph ? "bold" : "duotone")} />;
  }
  Icon.displayName = name;
  return Icon;
}

export const AlertTriangle = make(PWarning, false, "AlertTriangle");
export const Armchair = make(PArmchair, false, "Armchair");
export const ArrowBigUp = make(PArrowFatUp, true, "ArrowBigUp");
export const ArrowDown = make(PArrowDown, true, "ArrowDown");
export const ArrowDownLeft = make(PArrowDownLeft, true, "ArrowDownLeft");
export const ArrowLeft = make(PArrowLeft, true, "ArrowLeft");
export const ArrowRight = make(PArrowRight, true, "ArrowRight");
export const ArrowRightLeft = make(PArrowsLeftRight, true, "ArrowRightLeft");
export const ArrowUpRight = make(PArrowUpRight, true, "ArrowUpRight");
export const Baby = make(PBaby, false, "Baby");
export const BadgeCheck = make(PSealCheck, false, "BadgeCheck");
export const BadgePercent = make(PSealPercent, false, "BadgePercent");
export const Ban = make(PProhibit, false, "Ban");
export const Banknote = make(PMoney, false, "Banknote");
export const Bike = make(PBicycle, false, "Bike");
export const Blocks = make(PShapes, false, "Blocks");
export const BookOpen = make(PBookOpen, false, "BookOpen");
export const Cake = make(PCake, false, "Cake");
export const Calculator = make(PCalculator, false, "Calculator");
export const CalendarClock = make(PCalendarDots, false, "CalendarClock");
export const CalendarDays = make(PCalendarBlank, false, "CalendarDays");
export const Camera = make(PCamera, false, "Camera");
export const Car = make(PCar, false, "Car");
export const Check = make(PCheck, true, "Check");
export const CheckCheck = make(PChecks, true, "CheckCheck");
export const CheckCircle2 = make(PCheckCircle, false, "CheckCircle2");
export const CheckSquare = make(PCheckSquare, false, "CheckSquare");
export const ChevronDown = make(PCaretDown, true, "ChevronDown");
export const ChevronLeft = make(PCaretLeft, true, "ChevronLeft");
export const ChevronRight = make(PCaretRight, true, "ChevronRight");
export const ChevronUp = make(PCaretUp, true, "ChevronUp");
export const ChevronsLeft = make(PCaretDoubleLeft, true, "ChevronsLeft");
export const ChevronsRight = make(PCaretDoubleRight, true, "ChevronsRight");
export const CircleAlert = make(PWarningCircle, false, "CircleAlert");
export const CircleCheck = make(PCheckCircle, false, "CircleCheck");
export const CircleX = make(PXCircle, false, "CircleX");
export const Clock = make(PClock, false, "Clock");
export const Clock3 = make(PClock, false, "Clock3");
export const Coins = make(PCoins, false, "Coins");
export const Contact = make(PAddressBook, false, "Contact");
export const Copy = make(PCopy, false, "Copy");
export const CreditCard = make(PCreditCard, false, "CreditCard");
export const Crown = make(PCrown, false, "Crown");
export const Download = make(PDownloadSimple, true, "Download");
export const ExternalLink = make(PArrowSquareOut, true, "ExternalLink");
export const Eye = make(PEye, false, "Eye");
export const EyeOff = make(PEyeSlash, false, "EyeOff");
export const Factory = make(PFactory, false, "Factory");
export const FileText = make(PFileText, false, "FileText");
export const Flame = make(PFire, false, "Flame");
export const Flower2 = make(PFlower, false, "Flower2");
export const FolderTree = make(PTreeStructure, false, "FolderTree");
export const Frame = make(PFrameCorners, false, "Frame");
export const GalleryHorizontalEnd = make(PSlideshow, false, "GalleryHorizontalEnd");
export const Gamepad2 = make(PGameController, false, "Gamepad2");
export const Gift = make(PGift, false, "Gift");
export const Globe = make(PGlobe, false, "Globe");
export const GripVertical = make(PDotsSixVertical, true, "GripVertical");
export const Hand = make(PHand, false, "Hand");
export const Heart = make(PHeart, false, "Heart");
export const HeartHandshake = make(PHandshake, false, "HeartHandshake");
export const History = make(PClockCounterClockwise, false, "History");
export const Home = make(PHouse, false, "Home");
export const House = make(PHouse, false, "House");
export const Image = make(PImage, false, "Image");
export const ImagePlus = make(PImageSquare, false, "ImagePlus");
export const Images = make(PImages, false, "Images");
export const Inbox = make(PTray, false, "Inbox");
export const Info = make(PInfo, false, "Info");
export const Lamp = make(PLamp, false, "Lamp");
export const Laptop = make(PLaptop, false, "Laptop");
export const LayoutDashboard = make(PSquaresFour, false, "LayoutDashboard");
export const LayoutGrid = make(PGridFour, false, "LayoutGrid");
export const LayoutTemplate = make(PLayout, false, "LayoutTemplate");
export const Loader2 = make(PCircleNotch, true, "Loader2");
export const Lock = make(PLock, false, "Lock");
export const LogIn = make(PSignIn, false, "LogIn");
export const LogOut = make(PSignOut, false, "LogOut");
export const Mail = make(PEnvelopeSimple, false, "Mail");
export const MapPin = make(PMapPin, false, "MapPin");
export const Medal = make(PMedal, false, "Medal");
export const Megaphone = make(PMegaphone, false, "Megaphone");
export const Menu = make(PList, true, "Menu");
export const MessageCircle = make(PChatCircle, false, "MessageCircle");
export const MessageCircleHeart = make(PChatCircleDots, false, "MessageCircleHeart");
export const MessageSquareHeart = make(PChatCenteredDots, false, "MessageSquareHeart");
export const MessageSquareText = make(PChatCenteredText, false, "MessageSquareText");
export const Minus = make(PMinus, true, "Minus");
export const Moon = make(PMoon, false, "Moon");
export const MousePointerClick = make(PCursorClick, false, "MousePointerClick");
export const Navigation = make(PNavigationArrow, false, "Navigation");
export const Package = make(PPackage, false, "Package");
export const PackageCheck = make(PPackage, false, "PackageCheck");
export const PackageOpen = make(PBoxArrowDown, false, "PackageOpen");
export const PackageSearch = make(PMagnifyingGlass, false, "PackageSearch");
export const PartyPopper = make(PConfetti, false, "PartyPopper");
export const Pause = make(PPause, false, "Pause");
export const Pencil = make(PPencilSimple, false, "Pencil");
export const Percent = make(PPercent, true, "Percent");
export const Phone = make(PPhone, false, "Phone");
export const Play = make(PPlay, false, "Play");
export const Plus = make(PPlus, true, "Plus");
export const Puzzle = make(PPuzzlePiece, false, "Puzzle");
export const Quote = make(PQuotes, true, "Quote");
export const Radar = make(PBroadcast, false, "Radar");
export const RefreshCcw = make(PArrowsCounterClockwise, true, "RefreshCcw");
export const RefreshCw = make(PArrowsClockwise, true, "RefreshCw");
export const Rocket = make(PRocketLaunch, false, "Rocket");
export const RotateCcw = make(PArrowCounterClockwise, true, "RotateCcw");
export const Save = make(PFloppyDisk, false, "Save");
export const Search = make(PMagnifyingGlass, false, "Search");
export const Send = make(PPaperPlaneRight, false, "Send");
export const Settings = make(PGear, false, "Settings");
export const Settings2 = make(PGearSix, false, "Settings2");
export const ShieldCheck = make(PShieldCheck, false, "ShieldCheck");
export const ShieldOff = make(PShieldSlash, false, "ShieldOff");
export const ShoppingBag = make(PShoppingBag, false, "ShoppingBag");
export const ShoppingCart = make(PShoppingCart, false, "ShoppingCart");
export const SkipForward = make(PSkipForward, false, "SkipForward");
export const SlidersHorizontal = make(PSlidersHorizontal, false, "SlidersHorizontal");
export const Smartphone = make(PDeviceMobile, false, "Smartphone");
export const Sofa = make(PCouch, false, "Sofa");
export const Sparkle = make(PSparkle, false, "Sparkle");
export const Sparkles = make(PSparkle, false, "Sparkles");
export const Square = make(PSquare, false, "Square");
export const Star = make(PStar, false, "Star");
export const Store = make(PStorefront, false, "Store");
export const Sun = make(PSun, false, "Sun");
export const Tag = make(PTag, false, "Tag");
export const ThumbsUp = make(PThumbsUp, false, "ThumbsUp");
export const Trash2 = make(PTrash, false, "Trash2");
export const Trees = make(PTree, false, "Trees");
export const TrendingDown = make(PTrendDown, false, "TrendingDown");
export const TriangleAlert = make(PWarning, false, "TriangleAlert");
export const Trophy = make(PTrophy, false, "Trophy");
export const Truck = make(PTruck, false, "Truck");
export const Undo2 = make(PArrowUUpLeft, true, "Undo2");
export const UserCheck = make(PUserCheck, false, "UserCheck");
export const UserRound = make(PUser, false, "UserRound");
export const Users = make(PUsers, false, "Users");
export const UtensilsCrossed = make(PForkKnife, false, "UtensilsCrossed");
export const Video = make(PVideoCamera, false, "Video");
export const Volume2 = make(PSpeakerHigh, false, "Volume2");
export const VolumeX = make(PSpeakerSlash, false, "VolumeX");
export const Wallet = make(PWallet, false, "Wallet");
export const X = make(PX, true, "X");
export const XCircle = make(PXCircle, false, "XCircle");
export const Zap = make(PLightning, false, "Zap");
