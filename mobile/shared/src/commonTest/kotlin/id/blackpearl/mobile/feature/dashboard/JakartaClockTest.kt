package id.blackpearl.mobile.feature.dashboard

import kotlin.test.Test
import kotlin.test.assertEquals

class JakartaClockTest {
    @Test
    fun formatsIndonesianDateDayAndTime() {
        val sample = JakartaClockParts(
            year = 2027,
            month = 1,
            dayOfMonth = 1,
            dayOfWeek = 6, // Friday
            hour = 17,
            minute = 55,
            second = 7,
        )
        assertEquals("1 Januari 2027", sample.formatDate())
        assertEquals("Jumat", sample.formatDay())
        assertEquals("17.55.07", sample.formatTime())
    }

    @Test
    fun formatsInitialsAndRoleLabel() {
        assertEquals("SA", formatUserInitials("Super Admin"))
        assertEquals("AD", formatUserInitials("admin"))
        assertEquals("U", formatUserInitials("   "))
        assertEquals("Super Admin", formatRoleLabel("superadmin"))
        assertEquals("Tenant Admin", formatRoleLabel("tenant_admin"))
        assertEquals("Authenticated User", formatRoleLabel(null))
    }
}
