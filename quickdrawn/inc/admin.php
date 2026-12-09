<?php
/**
 * The Quickdrawn menu: the walls, the page of each, and the files to send for them.
 *
 * A file is sent in three times: it is checked, the result is shown, then it is saved, or not. The
 * check is kept an hour for its user (a transient), and its image waits in uploads/quickdrawn/_pending/,
 * a folder no wall can have, its id having no "_". The preview carries a fingerprint of the check: if
 * another file was checked meanwhile, in another tab, saving is refused rather than saving a file no
 * one has seen.
 *
 * @package Quickdrawn
 */

defined( 'ABSPATH' ) || exit;

add_action(
	'admin_menu',
	function () {
		add_menu_page( __( 'Quickdrawn: the walls', 'quickdrawn' ), 'Quickdrawn', QUICKDRAWN_CAPABILITY, 'quickdrawn', 'quickdrawn_page', 'dashicons-location-alt', 21 );
	}
);
add_action( 'admin_post_quickdrawn_check', 'quickdrawn_check' );
add_action( 'admin_post_quickdrawn_save', 'quickdrawn_save' );
add_action( 'admin_post_quickdrawn_download', 'quickdrawn_download' );
add_action( 'admin_post_quickdrawn_rename', 'quickdrawn_rename' );
add_action( 'admin_post_quickdrawn_change_id', 'quickdrawn_change_id' );
add_action( 'admin_post_quickdrawn_delete', 'quickdrawn_delete' );

/** The address of the Quickdrawn page, with parameters: wall for the page of a wall. */
function quickdrawn_url( $args = array() ) {
	return add_query_arg( $args, admin_url( 'admin.php?page=quickdrawn' ) );
}

/** Goes back to the Quickdrawn page with a message, on the page of $wall if any, plus $more; stops there. */
function quickdrawn_back( $message, $wall = '', $more = array() ) {
	wp_safe_redirect( quickdrawn_url( array_filter( compact( 'message', 'wall' ) + $more, 'strlen' ) ) );
	exit;
}

/** The link that downloads the routes.json of a wall. */
function quickdrawn_download_url( $id ) {
	return wp_nonce_url( admin_url( 'admin-post.php?action=quickdrawn_download&wall=' . $id ), 'quickdrawn_download' );
}

/** What every action checks: the right to change the walls, and the token of its form. */
function quickdrawn_authorize( $action ) {
	// A request bigger than the server takes arrives empty, without even the token of its form: say why.
	if ( empty( $_POST ) && ! empty( $_SERVER['CONTENT_LENGTH'] ) ) { // phpcs:ignore WordPress.Security.NonceVerification.Missing -- nothing is changed
		quickdrawn_back( 'too-big' );
	}
	if ( ! current_user_can( QUICKDRAWN_CAPABILITY ) ) {
		wp_die( esc_html__( 'You are not allowed to change the walls.', 'quickdrawn' ), 403 );
	}
	check_admin_referer( $action );
}

/** The wall an action is about, which must exist. */
function quickdrawn_requested_wall() {
	$id = sanitize_key( wp_unslash( $_REQUEST['wall'] ?? '' ) ); // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- checked by quickdrawn_authorize()
	if ( ! isset( quickdrawn_walls()[ $id ] ) ) {
		quickdrawn_back( 'no-wall' );
	}
	return $id;
}

/** The identifier typed in a form. */
function quickdrawn_typed_id() {
	return strtolower( sanitize_text_field( wp_unslash( $_POST['wall_id'] ?? '' ) ) ); // phpcs:ignore WordPress.Security.NonceVerification.Missing -- checked by quickdrawn_authorize()
}

/** Why a wall cannot take the identifier $id ('bad-id', 'id-taken'), or '' when it can. */
function quickdrawn_id_refusal( $id ) {
	if ( ! quickdrawn_is_wall_id( $id ) ) {
		return 'bad-id';
	}
	return isset( quickdrawn_walls()[ $id ] ) ? 'id-taken' : '';
}

/** The name of the transient that keeps the last check of the user. */
function quickdrawn_check_key() {
	return 'quickdrawn_check_' . get_current_user_id();
}

/** The fingerprint of a check, or of what a wall shows: it ties the preview shown to what is saved. */
function quickdrawn_fingerprint( $check ) {
	return md5( (string) wp_json_encode( $check ) );
}

/**
 * The file sent with the form: array( 'path', 'name' ). Goes back to the page of $wall, with the reason,
 * when there is none or when it is too big.
 */
function quickdrawn_uploaded( $wall ) {
	$file  = $_FILES['quickdrawn_file'] ?? null; // phpcs:ignore WordPress.Security.NonceVerification.Missing, WordPress.Security.ValidatedSanitizedInput -- token checked before; the file is checked below and only read
	$error = is_array( $file ) ? (int) $file['error'] : UPLOAD_ERR_NO_FILE;
	if ( UPLOAD_ERR_OK === $error && ! is_uploaded_file( $file['tmp_name'] ) ) {
		$error = UPLOAD_ERR_NO_FILE;
	}
	if ( UPLOAD_ERR_OK === $error && $file['size'] > wp_max_upload_size() ) {
		$error = UPLOAD_ERR_FORM_SIZE;
	}
	if ( UPLOAD_ERR_OK !== $error ) {
		$messages = array(
			UPLOAD_ERR_NO_FILE   => 'no-file',
			UPLOAD_ERR_INI_SIZE  => 'too-big',
			UPLOAD_ERR_FORM_SIZE => 'too-big',
		);
		quickdrawn_back( $messages[ $error ] ?? 'upload-failed', $wall );
	}
	return array(
		'path' => $file['tmp_name'],
		'name' => sanitize_text_field( wp_unslash( $file['name'] ) ),
	);
}

/** The file system of WordPress, or back to the page of $wall when the site does not let it write files. */
function quickdrawn_filesystem_or_back( $wall ) {
	$filesystem = quickdrawn_filesystem();
	if ( ! $filesystem ) {
		quickdrawn_back( 'no-filesystem', $wall );
	}
	return $filesystem;
}

/** Keeps a check for its preview, with the state of its wall, and shows it. */
function quickdrawn_show_check( $check ) {
	$check['state'] = quickdrawn_fingerprint( quickdrawn_wall_data( $check['wall'] ) );
	if ( quickdrawn_has_error( $check['problems'] ) ) {
		// Nothing can be saved: only what to correct is kept.
		$check = array_merge(
			$check,
			array(
				'plan'   => null,
				'routes' => null,
				'image'  => null,
			)
		);
	}
	set_transient( quickdrawn_check_key(), $check, HOUR_IN_SECONDS );
	quickdrawn_back( '', '', array( 'step' => 'check' ) );
}

/**
 * Checks the file sent, then shows the result: an archive of Quickdrawn, for a new wall or for one it
 * replaces, or the routes.json of a wall.
 */
function quickdrawn_check() {
	quickdrawn_authorize( 'quickdrawn_check' );
	$wall      = isset( $_POST['wall'] ) && '' !== $_POST['wall'] ? quickdrawn_requested_wall() : ''; // phpcs:ignore WordPress.Security.NonceVerification.Missing, WordPress.Security.ValidatedSanitizedInput -- checked by quickdrawn_authorize(); only compared with ''
	$upload    = quickdrawn_uploaded( $wall );
	$extension = strtolower( pathinfo( $upload['name'], PATHINFO_EXTENSION ) );
	if ( 'zip' === $extension ) {
		$check = quickdrawn_check_archive( $wall, $upload );
	} elseif ( 'json' === $extension && '' !== $wall ) {
		$check = quickdrawn_check_routes( $wall, $upload );
	} else {
		quickdrawn_back( 'wrong-file', $wall );
	}
	quickdrawn_show_check( $check );
}

/** The check of an archive of Quickdrawn, for a new wall or for one it replaces. */
function quickdrawn_check_archive( $wall, $upload ) {
	$filesystem = quickdrawn_filesystem_or_back( $wall );
	$folder     = get_temp_dir() . 'quickdrawn-' . wp_generate_password( 12, false );
	$unzipped   = unzip_file( $upload['path'], $folder );
	$plan_text  = is_file( $folder . '/plan.json' ) ? $filesystem->get_contents( $folder . '/plan.json' ) : null;
	$routes_text = is_file( $folder . '/routes.json' ) ? $filesystem->get_contents( $folder . '/routes.json' ) : null;
	$name       = preg_replace( '/\.zip$/i', '', $upload['name'] );
	$problems   = array();
	$image      = null;
	if ( is_wp_error( $unzipped ) ) {
		$problems[] = quickdrawn_problem( 'error', 'not_archive' );
	} elseif ( null === $plan_text || ! is_file( $folder . '/plan.webp' ) ) {
		$problems[] = quickdrawn_problem( 'error', 'archive_incomplete' );
	} else {
		$read     = quickdrawn_read_plan( $plan_text );
		$problems = $read['problems'];
		if ( null !== $read['plan'] ) {
			$problems = array_merge( $problems, quickdrawn_check_image( $folder . '/plan.webp', $read['plan'] ) );
			if ( null === $routes_text ) {
				// The routes of a wall replaced stay, on its new plan.
				$routes_text = '' === $wall ? null : quickdrawn_wall_data( $wall )['routes'];
				$problems[]  = quickdrawn_problem( 'warning', null === $routes_text ? 'no_routes' : 'routes_kept' );
			}
			if ( null !== $routes_text ) {
				$routes   = quickdrawn_read_routes( $routes_text, $read['plan'] );
				$problems = array_merge( $problems, $routes['problems'] );
				if ( '' !== quickdrawn_trim( $routes['routes']->wall ?? '' ) ) {
					$name = $routes['routes']->wall;
				}
			}
		}
		if ( ! quickdrawn_has_error( $problems ) ) {
			$image = quickdrawn_keep_image( $filesystem, $folder . '/plan.webp' );
		}
	}
	$filesystem->delete( $folder, true );
	if ( false === $image ) {
		quickdrawn_back( 'save-failed', $wall );
	}
	return array(
		'wall'     => $wall,
		'name'     => quickdrawn_trim( $name ),
		'file'     => $upload['name'],
		'plan'     => $plan_text,
		'routes'   => $routes_text,
		'image'    => $image,
		'problems' => $problems,
	);
}

/**
 * Keeps the image of a check until it is saved, in place of the one the user checked before; returns its
 * name, or false when it cannot be written.
 */
function quickdrawn_keep_image( $filesystem, $path ) {
	$folder = quickdrawn_folder( '_pending' )['dir'];
	$prefix = get_current_user_id() . '-';
	foreach ( glob( $folder . '/' . $prefix . '*.webp' ) ?: array() as $old ) {
		wp_delete_file( $old );
	}
	$name = $prefix . wp_generate_password( 16, false ) . '.webp';
	return wp_mkdir_p( $folder ) && $filesystem->copy( $path, $folder . '/' . $name, true ) ? $name : false;
}

/** The check of a routes.json sent alone, against the plan of its wall. */
function quickdrawn_check_routes( $wall, $upload ) {
	$routes_text = quickdrawn_filesystem_or_back( $wall )->get_contents( $upload['path'] );
	$plan_text   = quickdrawn_wall_data( $wall )['plan'];
	return array(
		'wall'     => $wall,
		'file'     => $upload['name'],
		'plan'     => $plan_text,
		'routes'   => $routes_text,
		'image'    => null,
		'problems' => quickdrawn_read_routes( $routes_text, quickdrawn_read_plan( $plan_text )['plan'] )['problems'],
	);
}

/** Saves what was checked and shown: a new wall, or the files of a wall. */
function quickdrawn_save() {
	quickdrawn_authorize( 'quickdrawn_save' );
	$check = get_transient( quickdrawn_check_key() );
	if ( ! $check || quickdrawn_has_error( $check['problems'] ) ) {
		quickdrawn_back( 'expired' );
	}
	if ( ! hash_equals( quickdrawn_fingerprint( $check ), sanitize_key( wp_unslash( $_POST['fingerprint'] ?? '' ) ) ) ) { // phpcs:ignore WordPress.Security.NonceVerification.Missing -- checked by quickdrawn_authorize()
		quickdrawn_back( 'other-check', '', array( 'step' => 'check' ) );
	}
	$walls = quickdrawn_walls();
	if ( '' === $check['wall'] ) {
		$name    = sanitize_text_field( wp_unslash( $_POST['wall_name'] ?? '' ) ); // phpcs:ignore WordPress.Security.NonceVerification.Missing -- checked by quickdrawn_authorize()
		$id      = quickdrawn_typed_id();
		$refusal = '' === $name ? 'no-name' : quickdrawn_id_refusal( $id );
		if ( '' !== $refusal ) {
			quickdrawn_back(
				$refusal,
				'',
				array(
					'step'      => 'check',
					'wall_name' => rawurlencode( $name ),
					'wall_id'   => rawurlencode( $id ),
				)
			);
		}
	} elseif ( isset( $walls[ $check['wall'] ] ) ) {
		$id   = $check['wall'];
		$name = $walls[ $id ]['name'];
		// Saved meanwhile by another person, or in another tab: the check was made on files that are gone.
		if ( quickdrawn_fingerprint( quickdrawn_wall_data( $id ) ) !== $check['state'] ) {
			delete_transient( quickdrawn_check_key() );
			quickdrawn_back( 'wall-changed', $id );
		}
	} else {
		quickdrawn_back( 'no-wall' );
	}
	$image = null === $check['image'] ? null : quickdrawn_folder( '_pending' )['dir'] . '/' . $check['image'];
	if ( ! quickdrawn_save_wall( $id, $name, $check['file'], $check['plan'], $check['routes'], $image ) ) {
		quickdrawn_back( 'save-failed', '', array( 'step' => 'check' ) );
	}
	delete_transient( quickdrawn_check_key() );
	quickdrawn_back( 'saved', $id );
}

/** Downloads the routes of a wall: the routes.json sent last, as it was. */
function quickdrawn_download() {
	quickdrawn_authorize( 'quickdrawn_download' );
	$wall   = quickdrawn_requested_wall();
	$routes = quickdrawn_wall_data( $wall )['routes'];
	if ( null === $routes ) {
		quickdrawn_back( 'no-routes', $wall );
	}
	nocache_headers();
	header( 'Content-Type: application/json; charset=utf-8' );
	header( 'Content-Disposition: attachment; filename="' . $wall . '.routes.json"' );
	echo $routes; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- the file as it was sent, not HTML
	exit;
}

/** Gives a wall another name. */
function quickdrawn_rename() {
	quickdrawn_authorize( 'quickdrawn_rename' );
	$wall = quickdrawn_requested_wall();
	$name = sanitize_text_field( wp_unslash( $_POST['wall_name'] ?? '' ) ); // phpcs:ignore WordPress.Security.NonceVerification.Missing -- checked by quickdrawn_authorize()
	if ( '' !== $name ) {
		quickdrawn_rename_wall( $wall, $name );
	}
	quickdrawn_back( '' === $name ? 'no-name' : 'renamed', $wall );
}

/** Gives a wall another identifier. */
function quickdrawn_change_id() {
	quickdrawn_authorize( 'quickdrawn_change_id' );
	$wall = quickdrawn_requested_wall();
	$id   = quickdrawn_typed_id();
	if ( $id === $wall ) {
		quickdrawn_back( '', $wall );
	}
	$refusal = quickdrawn_id_refusal( $id );
	if ( '' === $refusal && ! quickdrawn_change_wall_id( $wall, $id ) ) {
		$refusal = 'save-failed';
	}
	if ( '' === $refusal ) {
		quickdrawn_back( 'id-changed', $id );
	}
	quickdrawn_back( $refusal, $wall, array( 'wall_id' => rawurlencode( $id ) ) );
}

/** Deletes a wall. */
function quickdrawn_delete() {
	quickdrawn_authorize( 'quickdrawn_delete' );
	quickdrawn_delete_wall( quickdrawn_requested_wall() );
	quickdrawn_back( 'deleted' );
}

/* ---------- The page ---------- */

/** The Quickdrawn page: the preview of a check, the page of a wall, or the list of the walls. */
function quickdrawn_page() {
	// phpcs:disable WordPress.Security.NonceVerification.Recommended -- display only
	$step    = sanitize_key( wp_unslash( $_GET['step'] ?? '' ) );
	$message = sanitize_key( wp_unslash( $_GET['message'] ?? '' ) );
	$wall    = sanitize_key( wp_unslash( $_GET['wall'] ?? '' ) );
	// phpcs:enable
	$walls = quickdrawn_walls();
	$check = 'check' === $step ? get_transient( quickdrawn_check_key() ) : false;
	if ( 'check' === $step && ! $check ) {
		$message = 'expired';
	}
	if ( '' !== $wall && ! isset( $walls[ $wall ] ) ) {
		$wall    = '';
		$message = 'no-wall';
	}
	echo '<div class="wrap">';
	if ( '' !== $wall && ! $check ) {
		printf( '<p><a href="%s">← %s</a></p>', esc_url( quickdrawn_url() ), esc_html__( 'Back to the walls', 'quickdrawn' ) );
		printf( '<h1>%s <code>%s</code></h1>', esc_html( $walls[ $wall ]['name'] ), esc_html( $wall ) );
	} else {
		echo '<h1>' . esc_html__( 'Quickdrawn: the walls', 'quickdrawn' ) . '</h1>';
	}
	quickdrawn_notice( $message );
	if ( $check ) {
		quickdrawn_preview( $check );
	} elseif ( '' !== $wall ) {
		quickdrawn_wall_page( $wall, $walls[ $wall ] );
	} else {
		quickdrawn_send_form();
		quickdrawn_wall_table( $walls );
	}
	echo '</div>';
}

/** The notice that tells what an action did, or why it did not. */
function quickdrawn_notice( $message ) {
	$wall_id  = sanitize_text_field( wp_unslash( $_GET['wall_id'] ?? '' ) ); // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- display only
	$messages = array(
		'saved'         => array( 'success', __( 'The wall is saved.', 'quickdrawn' ) ),
		'renamed'       => array( 'success', __( 'The wall is renamed.', 'quickdrawn' ) ),
		'id-changed'    => array( 'success', __( 'The identifier of the wall is changed.', 'quickdrawn' ) ),
		'deleted'       => array( 'success', __( 'The wall is deleted.', 'quickdrawn' ) ),
		'expired'       => array( 'warning', __( 'The check is no longer available (after an hour, or because of errors): send the file again.', 'quickdrawn' ) ),
		'other-check'   => array( 'warning', __( 'Nothing was saved: another file was checked since this preview (in another tab?). Here is the preview of the last file checked.', 'quickdrawn' ) ),
		'wall-changed'  => array( 'warning', __( 'Nothing was saved: the wall changed since this check (saved by another person, or in another tab). Send the file again.', 'quickdrawn' ) ),
		'no-file'       => array( 'error', __( 'No file was received: choose the file, then send it.', 'quickdrawn' ) ),
		/* translators: %s: the largest size of a file the site accepts, such as 8 MB. */
		'too-big'       => array( 'error', sprintf( __( 'This file is too big: the site accepts files up to %s.', 'quickdrawn' ), size_format( wp_max_upload_size() ) ) ),
		'upload-failed' => array( 'error', __( 'The file could not be received (a cut, a problem of the server): try again.', 'quickdrawn' ) ),
		'wrong-file'    => array( 'error', __( 'This file cannot be sent here: send the archive that Quickdrawn exports (.zip), or, for a wall that exists, its routes.json.', 'quickdrawn' ) ),
		'no-filesystem' => array( 'error', __( 'This site does not let WordPress write files: ask its host.', 'quickdrawn' ) ),
		'save-failed'   => array( 'error', __( 'The image could not be written in the folder of the uploads: nothing was saved.', 'quickdrawn' ) ),
		'no-wall'       => array( 'error', __( 'This wall does not exist.', 'quickdrawn' ) ),
		'no-routes'     => array( 'error', __( 'This wall has no routes to download.', 'quickdrawn' ) ),
		'no-name'       => array( 'error', __( 'Give the wall a name.', 'quickdrawn' ) ),
		'bad-id'        => array( 'error', __( 'The identifier is made of small letters, figures and hyphens, such as big-wall, with 40 characters at most.', 'quickdrawn' ) ),
		/* translators: %s: the identifier of a wall, such as big-wall. */
		'id-taken'      => array( 'error', sprintf( __( 'The identifier %s is already that of another wall: choose another.', 'quickdrawn' ), $wall_id ) ),
	);
	if ( isset( $messages[ $message ] ) ) {
		wp_admin_notice( esc_html( $messages[ $message ][1] ), array( 'type' => $messages[ $message ][0] ) );
	}
}

/** The walls of the site, in a table, each with a link to its page. */
function quickdrawn_wall_table( $walls ) {
	echo '<h2>' . esc_html__( 'The walls', 'quickdrawn' ) . '</h2>';
	if ( ! $walls ) {
		echo '<p>' . esc_html__( 'No wall yet: send the archive of one, exported by Quickdrawn.', 'quickdrawn' ) . '</p>';
		return;
	}
	?>
	<table class="widefat striped">
		<thead>
			<tr>
				<th scope="col"><?php esc_html_e( 'Wall', 'quickdrawn' ); ?></th>
				<th scope="col"><?php esc_html_e( 'Lines', 'quickdrawn' ); ?></th>
				<th scope="col"><?php esc_html_e( 'Routes', 'quickdrawn' ); ?></th>
				<th scope="col"><?php esc_html_e( 'Last sent', 'quickdrawn' ); ?></th>
			</tr>
		</thead>
		<tbody>
		<?php
		foreach ( $walls as $id => $wall ) :
			$data = quickdrawn_wall_data( $id );
			$plan = quickdrawn_json( $data['plan'] );
			$page = quickdrawn_url( array( 'wall' => $id ) );
			?>
			<tr>
				<td>
					<strong><a href="<?php echo esc_url( $page ); ?>"><?php echo esc_html( $wall['name'] ); ?></a></strong>
					<code><?php echo esc_html( $id ); ?></code>
					<div class="row-actions visible">
						<a href="<?php echo esc_url( $page ); ?>"><?php esc_html_e( 'Edit', 'quickdrawn' ); ?></a>
						<?php if ( null !== $data['routes'] ) : ?>
							| <a href="<?php echo esc_url( quickdrawn_download_url( $id ) ); ?>"><?php esc_html_e( 'Download the routes (routes.json)', 'quickdrawn' ); ?></a>
						<?php endif; ?>
					</div>
				</td>
				<td><?php echo esc_html( count( $plan->lines ) ); ?></td>
				<td><?php echo esc_html( quickdrawn_route_count( $data['routes'], $plan ) ); ?></td>
				<td><?php echo esc_html( wp_date( get_option( 'date_format' ), $wall['date'] ) ); ?><br><?php echo esc_html( $wall['by'] ); ?></td>
			</tr>
		<?php endforeach; ?>
		</tbody>
	</table>
	<?php
}

/** The page of a wall: what it has, its name, the files to send for it, and its deletion. */
function quickdrawn_wall_page( $id, $wall ) {
	$data = quickdrawn_wall_data( $id );
	?>
	<p>
		<?php
		echo esc_html( quickdrawn_counts( quickdrawn_json( $data['plan'] ), $data['routes'] ) ) . '<br>';
		echo esc_html(
			sprintf(
				/* translators: 1: a date, 2: a time, 3: the name of a user, 4: the name of a file. */
				__( 'Sent on %1$s at %2$s by %3$s, from “%4$s”.', 'quickdrawn' ),
				wp_date( get_option( 'date_format' ), $wall['date'] ),
				wp_date( get_option( 'time_format' ), $wall['date'] ),
				$wall['by'],
				$wall['file']
			)
		);
		?>
	</p>
	<?php if ( null !== $data['routes'] ) : ?>
		<p><a class="button" href="<?php echo esc_url( quickdrawn_download_url( $id ) ); ?>"><?php esc_html_e( 'Download the routes (routes.json)', 'quickdrawn' ); ?></a></p>
	<?php endif; ?>
	<p><img src="<?php echo esc_url( quickdrawn_folder( $id )['url'] . '/' . $data['image'] ); ?>" alt="<?php esc_attr_e( 'The plan of the wall', 'quickdrawn' ); ?>" style="max-width: min(100%, 40rem); height: auto;"></p>
	<div style="display: flex; flex-wrap: wrap; column-gap: 2em;">
		<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
			<?php quickdrawn_hidden_fields( 'quickdrawn_rename', $id ); ?>
			<p>
				<label for="quickdrawn-name"><?php esc_html_e( 'Name', 'quickdrawn' ); ?></label>
				<input type="text" id="quickdrawn-name" name="wall_name" value="<?php echo esc_attr( $wall['name'] ); ?>" required>
				<button type="submit" class="button"><?php esc_html_e( 'Rename', 'quickdrawn' ); ?></button>
			</p>
		</form>
		<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
			<?php quickdrawn_hidden_fields( 'quickdrawn_change_id', $id ); ?>
			<p>
				<label for="quickdrawn-id"><?php esc_html_e( 'Identifier', 'quickdrawn' ); ?></label>
				<input type="text" id="quickdrawn-id" name="wall_id" value="<?php echo esc_attr( $id ); ?>" class="code" maxlength="<?php echo esc_attr( QUICKDRAWN_ID_LENGTH ); ?>" pattern="<?php echo esc_attr( QUICKDRAWN_ID_PATTERN ); ?>" required aria-describedby="quickdrawn-id-description">
				<button type="submit" class="button" aria-label="<?php esc_attr_e( 'Rename the identifier', 'quickdrawn' ); ?>"><?php esc_html_e( 'Rename', 'quickdrawn' ); ?></button>
			</p>
		</form>
	</div>
	<p class="description" id="quickdrawn-id-description"><?php esc_html_e( 'Small letters, figures and hyphens. The blocks, the shortcodes and the addresses of the wall use it: those that use an identifier changed afterwards no longer find the wall.', 'quickdrawn' ); ?></p>
	<p><?php esc_html_e( 'In the text of a page, these shortcodes give the numbers of the wall:', 'quickdrawn' ); ?></p>
	<ul>
		<?php foreach ( quickdrawn_shortcodes() as $name => $shortcode ) : ?>
			<li>
				<?php
				printf(
					/* translators: 1: a shortcode, such as [quickdrawn lines wall="big-wall"], 2: what it gives. */
					esc_html__( '%1$s: %2$s', 'quickdrawn' ),
					'<code style="user-select: all;">' . esc_html( "[quickdrawn $name wall=\"$id\"]" ) . '</code>',
					esc_html( $shortcode['gives'] )
				);
				?>
			</li>
		<?php endforeach; ?>
	</ul>
	<?php quickdrawn_send_form( $id ); ?>
	<hr>
	<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>" onsubmit="return confirm(<?php echo esc_attr( wp_json_encode( sprintf( /* translators: %s: the name of a wall. */ __( 'Delete the wall “%s”, its plan and its routes?', 'quickdrawn' ), $wall['name'] ) ) ); ?>)">
		<?php quickdrawn_hidden_fields( 'quickdrawn_delete', $id ); ?>
		<p><button type="submit" class="button button-link-delete"><?php esc_html_e( 'Delete this wall', 'quickdrawn' ); ?></button></p>
	</form>
	<?php
}

/** The hidden fields of a form: its action, its wall, and its token. */
function quickdrawn_hidden_fields( $action, $wall = '' ) {
	printf( '<input type="hidden" name="action" value="%s">', esc_attr( $action ) );
	if ( '' !== $wall ) {
		printf( '<input type="hidden" name="wall" value="%s">', esc_attr( $wall ) );
	}
	wp_nonce_field( $action );
}

/** "22 lines, 59 routes": what a plan and its routes have; $routes: the text of routes.json, or null. */
function quickdrawn_counts( $plan, $routes ) {
	$lines  = count( $plan->lines );
	$number = quickdrawn_route_count( $routes, $plan );
	return sprintf(
		/* translators: 1: a number of lines, such as "22 lines", 2: a number of routes, such as "59 routes". */
		__( '%1$s, %2$s.', 'quickdrawn' ),
		/* translators: %d: a number of lines. */
		sprintf( _n( '%d line', '%d lines', $lines, 'quickdrawn' ), $lines ),
		/* translators: %d: a number of routes. */
		sprintf( _n( '%d route', '%d routes', $number, 'quickdrawn' ), $number )
	);
}

/** The form to send files of Quickdrawn: for the wall $wall, or, without it, for a wall to choose or a new one. */
function quickdrawn_send_form( $wall = '' ) {
	?>
	<h2><?php esc_html_e( 'Send files of Quickdrawn', 'quickdrawn' ); ?></h2>
	<p><?php esc_html_e( 'The archive that Quickdrawn exports (.zip), with plan.json, plan.webp and routes.json, or, to change only the routes of a wall, its routes.json. The file is checked and shown first: nothing changes on the site before you save it.', 'quickdrawn' ); ?></p>
	<?php // The action is also in the address: a request too big for PHP arrives without its fields. ?>
	<form method="post" enctype="multipart/form-data" action="<?php echo esc_url( admin_url( 'admin-post.php?action=quickdrawn_check' ) ); ?>">
		<?php quickdrawn_hidden_fields( 'quickdrawn_check', $wall ); ?>
		<p style="display: flex; flex-wrap: wrap; align-items: center; gap: .5em 1.5em;">
			<?php if ( '' === $wall ) : ?>
				<span>
					<label for="quickdrawn-wall"><?php esc_html_e( 'For', 'quickdrawn' ); ?></label>
					<select id="quickdrawn-wall" name="wall">
						<option value=""><?php esc_html_e( 'A new wall', 'quickdrawn' ); ?></option>
						<?php foreach ( quickdrawn_walls() as $id => $one ) : ?>
							<option value="<?php echo esc_attr( $id ); ?>">
								<?php
								/* translators: %s: the name of a wall. */
								echo esc_html( sprintf( __( 'The wall “%s”, replaced', 'quickdrawn' ), $one['name'] ) );
								?>
							</option>
						<?php endforeach; ?>
					</select>
				</span>
			<?php endif; ?>
			<input type="file" name="quickdrawn_file" accept=".zip,.json,application/zip,application/json" required aria-label="<?php esc_attr_e( 'File', 'quickdrawn' ); ?>">
			<button type="submit" class="button button-primary"><?php esc_html_e( 'Check the file', 'quickdrawn' ); ?></button>
		</p>
		<p class="description">
			<?php
			/* translators: %s: the largest size of a file the site accepts, such as 8 MB. */
			echo esc_html( sprintf( __( 'Up to %s.', 'quickdrawn' ), size_format( wp_max_upload_size() ) ) );
			?>
		</p>
	</form>
	<?php
}

/** The result of a check: what is wrong, or what would be saved, with the button to save it. */
function quickdrawn_preview( $check ) {
	$back = sprintf( '<a href="%s">%s</a>', esc_url( quickdrawn_url() ), esc_html__( 'Back to the walls', 'quickdrawn' ) );
	/* translators: %s: the name of a file. */
	echo '<h2>' . esc_html( sprintf( __( 'Check of “%s”', 'quickdrawn' ), $check['file'] ) ) . '</h2>';
	$errors   = wp_list_filter( $check['problems'], array( 'level' => 'error' ) );
	$warnings = wp_list_filter( $check['problems'], array( 'level' => 'warning' ) );
	if ( $errors ) {
		quickdrawn_problem_list( 'error', __( 'Nothing was saved. Correct the file, then send it again:', 'quickdrawn' ), $errors );
		echo '<p>' . $back . '</p>'; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped above
		return;
	}
	if ( $warnings ) {
		quickdrawn_problem_list( 'warning', __( 'To look at (this does not keep you from saving):', 'quickdrawn' ), $warnings );
	}
	$routes = quickdrawn_json( $check['routes'] );
	echo '<p>' . esc_html( quickdrawn_counts( quickdrawn_json( $check['plan'] ), $check['routes'] ) ) . '</p>';
	?>
	<form method="post" action="<?php echo esc_url( admin_url( 'admin-post.php' ) ); ?>">
		<?php quickdrawn_hidden_fields( 'quickdrawn_save' ); ?>
		<input type="hidden" name="fingerprint" value="<?php echo esc_attr( quickdrawn_fingerprint( $check ) ); ?>">
		<?php
		if ( '' === $check['wall'] ) {
			// phpcs:disable WordPress.Security.NonceVerification.Recommended -- display only: what was typed before a refusal
			$name = isset( $_GET['wall_name'] ) ? sanitize_text_field( wp_unslash( $_GET['wall_name'] ) ) : $check['name'];
			$id   = isset( $_GET['wall_id'] ) ? sanitize_text_field( wp_unslash( $_GET['wall_id'] ) ) : quickdrawn_free_wall_id( $check['name'] );
			// phpcs:enable
			?>
			<p>
				<label for="quickdrawn-new-name"><?php esc_html_e( 'Name of the new wall', 'quickdrawn' ); ?></label><br>
				<input type="text" id="quickdrawn-new-name" name="wall_name" value="<?php echo esc_attr( $name ); ?>" class="regular-text" required>
			</p>
			<p>
				<label for="quickdrawn-new-id"><?php esc_html_e( 'Identifier', 'quickdrawn' ); ?></label><br>
				<input type="text" id="quickdrawn-new-id" name="wall_id" value="<?php echo esc_attr( $id ); ?>" class="regular-text code" maxlength="<?php echo esc_attr( QUICKDRAWN_ID_LENGTH ); ?>" pattern="<?php echo esc_attr( QUICKDRAWN_ID_PATTERN ); ?>" required aria-describedby="quickdrawn-new-id-description">
			</p>
			<p class="description" id="quickdrawn-new-id-description"><?php esc_html_e( 'Small letters, figures and hyphens. The blocks, the shortcodes and the addresses of the wall use it: those that use an identifier changed afterwards no longer find the wall.', 'quickdrawn' ); ?></p>
			<?php
		} else {
			$replaced = null === $check['image']
				/* translators: %s: the name of a wall. */
				? __( 'These routes will replace those of the wall “%s”.', 'quickdrawn' )
				/* translators: %s: the name of a wall. */
				: __( 'These files will replace the plan and the routes of the wall “%s”.', 'quickdrawn' );
			echo '<p>' . esc_html( sprintf( $replaced, quickdrawn_walls()[ $check['wall'] ]['name'] ?? '' ) ) . '</p>';
		}
		?>
		<p>
			<button type="submit" class="button button-primary"><?php esc_html_e( 'Save', 'quickdrawn' ); ?></button>
			<?php echo $back; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- escaped above ?>
		</p>
	</form>
	<?php
	if ( null !== $check['image'] ) {
		printf( '<p><img src="%s" alt="%s" style="max-width: 100%%; height: auto;"></p>', esc_url( quickdrawn_folder( '_pending' )['url'] . '/' . $check['image'] ), esc_attr__( 'The plan of the wall', 'quickdrawn' ) );
	}
	if ( null !== $routes ) {
		quickdrawn_route_table( $routes );
	}
}

/** A notice with a sentence and a list of problems. */
function quickdrawn_problem_list( $type, $intro, $problems ) {
	$items = '';
	foreach ( $problems as $problem ) {
		$items .= '<li>' . esc_html( quickdrawn_problem_message( $problem ) ) . '</li>';
	}
	wp_admin_notice(
		'<p>' . esc_html( $intro ) . '</p><ul>' . $items . '</ul>',
		array(
			'type'               => $type,
			'additional_classes' => array( 'inline' ),
			'paragraph_wrap'     => false,
		)
	);
}

/** The routes of routes.json, in a table, as they will be saved. */
function quickdrawn_route_table( $routes ) {
	$palette = quickdrawn_palette( $routes );
	?>
	<table class="widefat striped">
		<thead>
			<tr>
				<th scope="col"><?php esc_html_e( 'Pitch', 'quickdrawn' ); ?></th>
				<th scope="col"><?php esc_html_e( 'Grade', 'quickdrawn' ); ?></th>
				<th scope="col"><?php esc_html_e( 'Colour', 'quickdrawn' ); ?></th>
				<th scope="col"><?php esc_html_e( 'Name', 'quickdrawn' ); ?></th>
				<th scope="col"><?php esc_html_e( 'Setter', 'quickdrawn' ); ?></th>
				<th scope="col"><?php esc_html_e( 'Date', 'quickdrawn' ); ?></th>
				<th scope="col"><?php esc_html_e( 'Instructions', 'quickdrawn' ); ?></th>
			</tr>
		</thead>
		<tbody>
		<?php foreach ( $routes->pitches as $route ) : ?>
			<tr>
				<td><?php echo esc_html( quickdrawn_pitch_name( $route->pitch ) ); ?></td>
				<td><?php echo esc_html( $route->grade ?? '' ); ?></td>
				<td>
					<?php
					foreach ( quickdrawn_route_colours( quickdrawn_written_colours( $route->color ), $palette ) as $colour ) {
						printf(
							'<span style="display: inline-block; width: 12px; height: 12px; border-radius: 50%%; vertical-align: -1px; box-shadow: inset 0 0 0 1px rgba(0, 0, 0, .3); background: %s;"></span> %s ',
							esc_attr( $colour['hex'] ),
							esc_html( $colour['name'] ?? $colour['hex'] )
						);
					}
					?>
				</td>
				<td><?php echo esc_html( $route->name ?? '' ); ?></td>
				<td><?php echo esc_html( $route->setter ?? '' ); ?></td>
				<td><?php echo esc_html( $route->date ?? '' ); ?></td>
				<td><?php echo esc_html( implode( ' / ', $route->instructions ?? array() ) ); ?></td>
			</tr>
		<?php endforeach; ?>
		</tbody>
	</table>
	<?php
}

/** The message of a problem found in a file, in the language of the site. */
function quickdrawn_problem_message( $problem ) {
	$args = $problem['args'];
	switch ( $problem['code'] ) {
		case 'not_archive':
			return __( 'This file is not a .zip archive that can be opened.', 'quickdrawn' );
		case 'archive_incomplete':
			return __( 'The archive has no plan.json or no plan.webp: export it again from Quickdrawn.', 'quickdrawn' );
		case 'json':
			/* translators: 1: the name of a file, 2: the reason, in English, given by PHP. */
			return sprintf( __( '%1$s is not written in valid JSON (%2$s).', 'quickdrawn' ), $args['file'], $args['reason'] );
		case 'not_format':
			/* translators: 1: the name of a file, 2: the name of a format, such as quickdrawn-plan. */
			return sprintf( __( '%1$s is not a file of Quickdrawn: its format is not “%2$s”.', 'quickdrawn' ), $args['file'], $args['format'] );
		case 'newer_version':
			/* translators: 1: the name of a file, 2 and 3: numbers of versions of its format. */
			return sprintf( __( '%1$s is written in version %2$d of its format, and this extension reads version %3$d: update the extension.', 'quickdrawn' ), $args['file'], $args['version'], $args['supported'] );
		case 'value':
			/* translators: 1: the name of a file, 2: a place in it, such as pitches[3].date (the date of the third route). */
			return sprintf( __( '%1$s, at %2$s: the value is missing or wrong.', 'quickdrawn' ), $args['file'], $args['place'] );
		case 'unknown_field':
			return sprintf(
				/* translators: 1: the name of a field, 2: a place in routes.json, such as pitches[3] (the third route), 3: the names of the fields possible there. */
				__( 'routes.json: the field “%1$s” is not one of the format, at %2$s. The fields possible there are: %3$s.', 'quickdrawn' ),
				$args['field'],
				'' === $args['place'] ? __( 'the top of the file', 'quickdrawn' ) : $args['place'],
				$args['known']
			);
		case 'pitch_without_line':
			/* translators: %s: the name of a pitch, such as 6b.2. */
			return sprintf( __( 'plan.json: the pitch %s is on no line.', 'quickdrawn' ), $args['pitch'] );
		case 'image_not_webp':
			return __( 'plan.webp is not a WebP image.', 'quickdrawn' );
		case 'image_size':
			/* translators: 1 and 2: the width and the height of the image, 3 and 4: those that plan.json gives, in pixels. */
			return sprintf( __( 'plan.webp is %1$d × %2$d pixels, and plan.json expects %3$d × %4$d.', 'quickdrawn' ), $args['width'], $args['height'], $args['plan_width'], $args['plan_height'] );
		case 'no_routes':
			return __( 'There is no routes.json: the wall will be shown without routes.', 'quickdrawn' );
		case 'routes_kept':
			return __( 'The archive has no routes.json: the routes of the wall are kept, and are checked here with its new plan.', 'quickdrawn' );
		case 'no_pitch':
			/* translators: 1: the rank of a route in routes.json, 2: the name of its pitch, such as 6b.2. */
			return sprintf( __( 'Route %1$d: the pitch %2$s is not on the plan.', 'quickdrawn' ), $args['route'], $args['pitch'] );
		case 'colour_to_choose':
			/* translators: 1: the rank of a route in routes.json, 2: the name of its pitch, such as 6b.2. */
			return sprintf( __( 'Route %1$d (pitch %2$s): its colour is still to choose.', 'quickdrawn' ), $args['route'], $args['pitch'] );
		case 'unknown_colour':
			/* translators: 1: the rank of a route in routes.json, 2: the name of its pitch, such as 6b.2, 3: a colour as written. */
			return sprintf( __( 'Route %1$d (pitch %2$s): “%3$s” is neither a colour of the palette nor a colour code.', 'quickdrawn' ), $args['route'], $args['pitch'], $args['colour'] );
		case 'same_colour':
			/* translators: 1: the name of a pitch, such as 6b.2, 2: the ranks of the routes, such as "4, 7". */
			return sprintf( __( 'The pitch %1$s has two routes of the same colour (routes %2$s).', 'quickdrawn' ), $args['pitch'], $args['routes'] );
		case 'example_text':
			$place = isset( $args['line'] )
				/* translators: %d: the number of a line. */
				? sprintf( __( 'Line %d', 'quickdrawn' ), $args['line'] )
				/* translators: 1: the rank of a route in routes.json, 2: the name of its pitch, such as 6b.2. */
				: sprintf( __( 'Route %1$d (pitch %2$s)', 'quickdrawn' ), $args['route'], $args['pitch'] );
			/* translators: 1: a line or a route, 2: a text between brackets. */
			return sprintf( __( '%1$s: “%2$s” is an example of the template, between brackets: replace it or remove it.', 'quickdrawn' ), $place, $args['text'] );
		case 'unnamed_colour':
			/* translators: %s: a colour code, such as #73339c. */
			return sprintf( __( 'The colour %s is not in the palette: add it there, with its name.', 'quickdrawn' ), $args['colour'] );
		case 'pitch_without_route':
			/* translators: %s: the name of a pitch, such as 6b.2. */
			return sprintf( __( 'The pitch %s has no route.', 'quickdrawn' ), $args['pitch'] );
	}
	return $problem['code'];
}
