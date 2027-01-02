import sidebarItems, { type menu } from "../vertical-sidebar/sidebarItem";

const horizontalItems: menu[] = sidebarItems.filter((item) => !item.header);

export default horizontalItems;
