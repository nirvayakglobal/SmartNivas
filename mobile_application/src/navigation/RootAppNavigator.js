import React from "react";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";

import PortalSelectionScreen from "../screens/auth/PortalSelectionScreen";
import GuardSocietyCodeScreen from "../screens/auth/GuardSocietyCodeScreen";
import MobileLoginPage from "../screens/auth/MobileLoginPage";
import MemberPhoneOtpScreen from "../screens/auth/MemberPhoneOtpScreen";
import MemberExistingAccountScreen from "../screens/auth/MemberExistingAccountScreen";
import MemberSocietySelectionScreen from "../screens/auth/MemberSocietySelectionScreen";
import MemberRegistrationDetailsScreen from "../screens/auth/MemberRegistrationDetailsScreen";
import MemberApprovalPendingScreen from "../screens/auth/MemberApprovalPendingScreen";
import SecurityGuardMainScreen from "../screens/guard/SecurityGuardMainScreen";
import ResidentMemberHomeScreen from "../screens/member/ResidentMemberHomeScreen";
import { COLORS } from "../theme/enterpriseTheme";

const RootStack = createNativeStackNavigator();

export default function RootAppNavigator({
  currentUser,
  portalMode,
  portalSetupLocked,
  guardSocietyConfig,
  pendingNoticeDeepLink,
  onConsumeNoticeDeepLink,
  onSelectPortal,
  onChangePortal,
  onGuardSocietyVerified,
  onResetGuardSociety,
  onLoginSuccess,
  onLogout,
}) {
  const resolveInitialAuthRoute = () => {
    if (!portalMode) {
      return "PortalSelection";
    }
    if (portalMode === "GUARD" && !guardSocietyConfig) {
      return "GuardSocietyCode";
    }
    return "MobileLogin";
  };

  return (
    <NavigationContainer>
      <RootStack.Navigator
        key={
          currentUser
            ? `signed-in-${currentUser.user_role}`
            : `signed-out-${portalMode || "none"}-${portalSetupLocked}`
        }
        initialRouteName={!currentUser ? resolveInitialAuthRoute() : undefined}
        screenOptions={{
          headerShown: false,
          gestureEnabled: true,
          animation: "slide_from_right",
          contentStyle: { backgroundColor: COLORS.surfaceBase },
        }}
      >
        {!currentUser ? (
          <RootStack.Group>
            {!portalSetupLocked ? (
              <RootStack.Screen
                name="PortalSelection"
                options={{ gestureEnabled: false }}
              >
                {(screenProps) => (
                  <PortalSelectionScreen
                    {...screenProps}
                    onSelectPortal={onSelectPortal}
                  />
                )}
              </RootStack.Screen>
            ) : null}

            {!portalSetupLocked || portalMode === "GUARD" ? (
              <RootStack.Screen name="GuardSocietyCode">
                {(screenProps) => (
                  <GuardSocietyCodeScreen
                    {...screenProps}
                    portalSetupLocked={portalSetupLocked}
                    onSocietyVerified={onGuardSocietyVerified}
                    onChangePortal={onChangePortal}
                  />
                )}
              </RootStack.Screen>
            ) : null}

            <RootStack.Screen name="MobileLogin">
              {(screenProps) => (
                <MobileLoginPage
                  {...screenProps}
                  portalMode={portalMode || "MEMBER"}
                  portalSetupLocked={portalSetupLocked}
                  guardSocietyConfig={guardSocietyConfig}
                  onChangePortal={portalSetupLocked ? undefined : onChangePortal}
                  onChangeGuardSociety={
                    portalSetupLocked ? undefined : onResetGuardSociety
                  }
                  onLoginSuccess={onLoginSuccess}
                />
              )}
            </RootStack.Screen>

            <RootStack.Screen name="MemberPhoneOtp" component={MemberPhoneOtpScreen} />
            <RootStack.Screen
              name="MemberExistingAccount"
              component={MemberExistingAccountScreen}
            />
            <RootStack.Screen
              name="MemberSocietySelection"
              component={MemberSocietySelectionScreen}
            />
            <RootStack.Screen
              name="MemberRegistrationDetails"
              component={MemberRegistrationDetailsScreen}
            />
            <RootStack.Screen
              name="MemberApprovalPending"
              component={MemberApprovalPendingScreen}
              options={{ gestureEnabled: false }}
            />
          </RootStack.Group>
        ) : currentUser.user_role === "GUARD" ? (
          <RootStack.Screen name="GuardMain" options={{ gestureEnabled: false }}>
            {(screenProps) => (
              <SecurityGuardMainScreen
                {...screenProps}
                currentUser={currentUser}
                onLogout={onLogout}
              />
            )}
          </RootStack.Screen>
        ) : (
          <RootStack.Screen name="MemberMain" options={{ gestureEnabled: false }}>
            {(screenProps) => (
              <ResidentMemberHomeScreen
                {...screenProps}
                currentUser={currentUser}
                onLogout={onLogout}
                pendingNoticeDeepLink={pendingNoticeDeepLink}
                onConsumeNoticeDeepLink={onConsumeNoticeDeepLink}
              />
            )}
          </RootStack.Screen>
        )}
      </RootStack.Navigator>
    </NavigationContainer>
  );
}
