import {
  IOMarkdown,
  IOScrollViewWithLargeHeader,
  useHeaderSecondLevel
} from '@io-eudiw-app/commons';
import {
  Alert,
  ContentWrapper,
  ListItemAction,
  VSpacer,
  VStack
} from '@pagopa/io-app-design-system';
import { useNavigation } from '@react-navigation/native';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { useItwRemoveCredentialWithConfirm } from '../../hooks/useItwRemoveCredentialWithConfirm';
import MAIN_ROUTES from '../../navigation/main/routes';
import WALLET_ROUTES from '../../navigation/wallet/routes';
import { useAppSelector } from '../../store';
import { itwCredentialsPidSelector } from '../../store/credentials';
import { selectIsRemoteKeyLocked } from '../../store/instance';
import { format } from '../../utils/dates';
import { StoredCredentialMetadata } from '../../utils/itwTypesUtils';

type ItwActiveActionsProps = {
  pid: StoredCredentialMetadata;
};

/**
 * Actions to manage an active IT-Wallet.
 */
const ItwActiveActions = ({ pid }: ItwActiveActionsProps) => {
  const { t } = useTranslation('hsm');
  const navigation = useNavigation();
  const isRemoteKeyLocked = useAppSelector(selectIsRemoteKeyLocked);
  const { confirmAndRemoveCredential } = useItwRemoveCredentialWithConfirm(pid);

  const changeHsmPasswordLabel = t('settings.itWallet.changeHsmPassword');
  const deactivateLabel = t(
    'presentation.credentialDetails.actions.deactivateItWallet'
  );

  return (
    <View>
      {/* The password can't be changed once the Remote WSCD key is locked */}
      {pid.remoteKey && !isRemoteKeyLocked && (
        <ListItemAction
          accessibilityLabel={changeHsmPasswordLabel}
          icon="securityPad"
          label={changeHsmPasswordLabel}
          onPress={() =>
            navigation.navigate(MAIN_ROUTES.HSM_PASSWORD_RESET.MAIN)
          }
          testID="itwChangeHsmPasswordActionTestID"
          variant="primary"
        />
      )}
      <ListItemAction
        accessibilityLabel={deactivateLabel}
        icon="trashcan"
        label={deactivateLabel}
        onPress={confirmAndRemoveCredential}
        testID="itwDeactivateActionTestID"
        variant="danger"
      />
    </View>
  );
};

/**
 * Screen which shows the information about IT-Wallet.
 * When IT-Wallet is active the user can change its password or deactivate it, otherwise the user can activate it.
 */
const ItwSettings = () => {
  const { t } = useTranslation('hsm');
  const navigation = useNavigation();
  const pid = useAppSelector(itwCredentialsPidSelector);

  useHeaderSecondLevel({ title: '' });

  return (
    <IOScrollViewWithLargeHeader
      actions={
        pid
          ? undefined
          : {
              primary: {
                label: t('settings.itWallet.activate'),
                onPress: () =>
                  navigation.navigate(MAIN_ROUTES.WALLET_NAV, {
                    screen: WALLET_ROUTES.PID_ISSUANCE.INSTANCE_CREATION
                  })
              },
              type: 'SingleButton'
            }
      }
      description={t('settings.itWallet.screenDescription')}
      title={{ label: t('settings.itWallet.title') }}
    >
      <ContentWrapper>
        <VStack space={24}>
          {pid?.issuedAt && (
            <Alert
              content={t('settings.itWallet.activation', {
                date: format(pid.issuedAt, 'DD-MM-YYYY')
              })}
              variant="success"
            />
          )}
          <IOMarkdown content={t('settings.itWallet.content')} />
        </VStack>
        {pid && (
          <>
            <VSpacer size={24} />
            <ItwActiveActions pid={pid} />
          </>
        )}
      </ContentWrapper>
    </IOScrollViewWithLargeHeader>
  );
};

export default ItwSettings;
