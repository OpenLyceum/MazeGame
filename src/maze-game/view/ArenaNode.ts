/**
 * ArenaNode.ts
 *
 * Renders the maze: floor, start tile, textured brick walls, finish tile with
 * sheen and goal marker overlay (color reflects collision/win state), a
 * win-celebration ring + "Goal!" label, vector arrows, and a glossy particle.
 *
 * step(dt) advances the collision-flicker animation and the win-pulse ring.
 */

import { type BooleanProperty, DerivedProperty, Multilink, stepTimer, type TimerListener } from "scenerystack/axon";
import { type Bounds2, Vector2 } from "scenerystack/dot";
import { Shape } from "scenerystack/kite";
import type { ModelViewTransform2 } from "scenerystack/phetcommon";
import {
  Circle,
  type Color,
  FireListener,
  LinearGradient,
  Node,
  Path,
  Rectangle,
  Text,
  Voicing,
  VoicingNode,
} from "scenerystack/scenery";
import { ArrowNode, PhetFont } from "scenerystack/scenery-phet";
import { Panel } from "scenerystack/sun";
import { Tandem } from "scenerystack/tandem";
import { Animation, Easing } from "scenerystack/twixt";
import MazeGameLayoutConstants from "../../common/MazeGameLayoutConstants.js";
import { StringManager } from "../../i18n/StringManager.js";
import MazeGameColors, { TRANSPARENT_COLOR } from "../../MazeGameColors.js";
import MazeGameConstants from "../../MazeGameConstants.js";
import { createModeDependentHelpTextProperty } from "../a11y/createA11yDerivedProperties.js";
import { ControlMode } from "../model/ControlMode.js";
import type { Level } from "../model/Level.js";
import type { MazeGameModel } from "../model/MazeGameModel.js";
import { TileType } from "../model/TileType.js";
import {
  createGoalOverlayNode,
  createParticleGlowFill,
  createParticleRadialFill,
  createParticleVisual,
  createWallFill,
  type ParticleVisualNodes,
} from "./ArenaPaints.js";

export class ArenaNode extends VoicingNode {
  private readonly particleTraceEnabledProperty: BooleanProperty;
  private readonly floorRect: Rectangle;
  private readonly winRing: Circle;
  private readonly goalText: Text;
  private readonly arenaBorder: Rectangle;
  // The trace is a chain of paths of bounded length, so that extending it redraws only the last one.
  private readonly traceLayer: Node;
  private readonly particleVisual: ParticleVisualNodes;
  private readonly finishSheen: Rectangle;
  private readonly finishOverlay: Node;
  private readonly velocityArrow: ArrowNode;
  private readonly accelerationArrow: ArrowNode;
  private traceModelPoints: Vector2[] = [];
  private currentTraceShape: Shape | null = null;
  private flickerTime = 0;
  private finishCenter = new Vector2(0, 0);
  private tileSizeView = 0;
  private velocityArrowScale = 0;
  private accelerationArrowScale = 0;
  private readonly modelRef: MazeGameModel;
  private readonly winPulseAnimation: Animation;

  private readonly particlePressListener: FireListener;
  private readonly particleControlHelpTextProperty: ReturnType<typeof createModeDependentHelpTextProperty>;
  private readonly particleHelpCallout: Panel;
  private readonly particleHelpFadeAnimation: Animation;
  private particleHelpHideTimeout: TimerListener | null = null;
  private readonly vectorMultilink: ReturnType<typeof Multilink.multilink>;
  private readonly wallColorMultilink: ReturnType<typeof Multilink.multilink>;
  private readonly derivedProperties: Array<{ dispose(): void }> = [];

  private readonly rebuildLevel = (level: Level): void => {
    const { wallsLayer, startTile, finishShadow, finishTile, finishSheen, finishOverlay } = this.levelLayoutRefs;
    const modelViewTransform = this.levelLayoutRefs.modelViewTransform;
    const tileSize = this.tileSizeView;
    if (tileSize <= 0) {
      return;
    }
    wallsLayer.removeAllChildren();
    const wallFill = createWallFill(tileSize, MazeGameColors.wallColorProperty, MazeGameColors.wallShadowColorProperty);
    for (let r = 0; r < level.data.length; r++) {
      const row = level.data[r];
      if (!row) {
        continue;
      }
      for (let c = 0; c < row.length; c++) {
        if (row[c] === TileType.WALL) {
          const x = modelViewTransform.modelToViewX(level.colToX(c));
          const y = modelViewTransform.modelToViewY(level.rowToY(r));
          wallsLayer.addChild(
            new Rectangle(x, y, tileSize, tileSize, {
              fill: wallFill,
              stroke: MazeGameColors.wallShadowColorProperty,
              lineWidth: MazeGameLayoutConstants.ARENA_WALL_LINE_WIDTH,
              cornerRadius: MazeGameLayoutConstants.ARENA_WALL_CORNER_RADIUS,
            }),
          );
        }
      }
    }

    const startGrid = level.startPosition();
    const startX = modelViewTransform.modelToViewX(level.colToX(startGrid.col));
    const startY = modelViewTransform.modelToViewY(level.rowToY(startGrid.row));
    startTile.setRect(startX, startY, tileSize, tileSize);

    const finishGrid = level.finishPosition();
    const finishX = modelViewTransform.modelToViewX(level.colToX(finishGrid.col));
    const finishY = modelViewTransform.modelToViewY(level.rowToY(finishGrid.row));
    const shadowOffset = Math.max(1, tileSize * 0.055);
    finishShadow.setRect(finishX + shadowOffset, finishY + shadowOffset, tileSize, tileSize);
    finishTile.setRect(finishX, finishY, tileSize, tileSize);
    finishSheen.setRect(finishX, finishY, tileSize, tileSize);
    finishSheen.fill = new LinearGradient(0, 0, tileSize, tileSize)
      .addColorStop(0, MazeGameColors.goalTileSheenColorProperty)
      .addColorStop(MazeGameLayoutConstants.ARENA_GOAL_SHEEN_FADE_STOP, TRANSPARENT_COLOR)
      .addColorStop(1, MazeGameColors.goalTileSheenColorProperty);
    finishOverlay.translation = new Vector2(finishX, finishY);
    finishOverlay.removeAllChildren();
    finishOverlay.addChild(createGoalOverlayNode(tileSize));

    this.finishCenter = new Vector2(finishX + tileSize / 2, finishY + tileSize / 2);
    this.winRing.setRadius(tileSize * MazeGameLayoutConstants.ARENA_WIN_RING_RADIUS_FACTOR);
    this.winRing.center = this.finishCenter;
    this.goalText.centerX = this.finishCenter.x;
    this.goalText.bottom = finishY - MazeGameConstants.GOAL_LABEL_GAP_VIEW;
  };

  private readonly syncParticlePosition = (position: Vector2): void => {
    this.particleVisual.root.translation = this.levelLayoutRefs.modelViewTransform.modelToViewPosition(position);
    this.syncHelpCalloutPosition();
  };

  private readonly syncHelpCalloutPosition = (): void => {
    const particleCenter = this.particleVisual.root.translation;
    const offset = MazeGameConstants.PARTICLE_HELP_CALLOUT_OFFSET_VIEW;
    this.particleHelpCallout.centerBottom = new Vector2(particleCenter.x, particleCenter.y - offset);
  };

  private readonly updateParticlePointerTarget = (): void => {
    const modelViewTransform = this.levelLayoutRefs.modelViewTransform;
    const particleRadiusView = modelViewTransform.modelToViewDeltaX(this.modelRef.particle.radius);
    const touchRadius = Math.max(particleRadiusView, MazeGameConstants.PARTICLE_MIN_TOUCH_RADIUS_VIEW);
    this.particleVisual.body.setRadius(particleRadiusView);
    this.particleVisual.body.fill = createParticleRadialFill(particleRadiusView);
    this.particleVisual.body.lineWidth = Math.max(
      1,
      particleRadiusView * MazeGameLayoutConstants.ARENA_PARTICLE_BODY_STROKE_RATIO,
    );
    this.particleVisual.glow.setRadius(particleRadiusView * MazeGameLayoutConstants.ARENA_PARTICLE_GLOW_RADIUS_RATIO);
    this.particleVisual.glow.fill = createParticleGlowFill(particleRadiusView);
    this.particleVisual.specular.setRadius(
      particleRadiusView * MazeGameLayoutConstants.ARENA_PARTICLE_SPECULAR_RADIUS_RATIO,
    );
    this.particleVisual.specular.centerX =
      -particleRadiusView * MazeGameLayoutConstants.ARENA_PARTICLE_SPECULAR_OFFSET_X_RATIO;
    this.particleVisual.specular.centerY =
      -particleRadiusView * MazeGameLayoutConstants.ARENA_PARTICLE_SPECULAR_OFFSET_Y_RATIO;
    const touchShape = Shape.circle(0, 0, touchRadius);
    this.particleVisual.root.mouseArea = touchShape;
    this.particleVisual.root.touchArea = touchShape;
    this.syncParticlePosition(this.modelRef.particle.position);
  };

  private readonly hideParticleHelpCallout = (): void => {
    if (this.particleHelpHideTimeout !== null) {
      stepTimer.clearTimeout(this.particleHelpHideTimeout);
      this.particleHelpHideTimeout = null;
    }
    this.particleHelpFadeAnimation.stop();
    this.particleHelpCallout.visible = false;
    this.particleHelpCallout.opacity = 1;
  };

  private readonly announceParticleControlHelp = (): void => {
    if (this.modelRef.wonProperty.value) {
      return;
    }

    this.syncHelpCalloutPosition();
    this.particleHelpCallout.visible = true;
    this.particleHelpCallout.opacity = 1;
    this.particleHelpFadeAnimation.stop();

    if (this.particleHelpHideTimeout !== null) {
      stepTimer.clearTimeout(this.particleHelpHideTimeout);
    }
    this.particleHelpHideTimeout = stepTimer.setTimeout((): void => {
      this.particleHelpHideTimeout = null;
      this.particleHelpFadeAnimation.start();
    }, MazeGameConstants.PARTICLE_HELP_VISIBLE_DURATION_MS);

    this.particleVisual.root.addAccessibleHelpResponse(this.particleControlHelpTextProperty);
    this.particleVisual.root.voicingSpeakHintResponse({ hintResponse: this.particleControlHelpTextProperty });
  };

  private readonly clearTrace = (): void => {
    this.traceModelPoints = [];
    this.currentTraceShape = null;
    for (const path of this.traceLayer.children) {
      path.dispose();
    }
  };

  private readonly appendTracePoint = (modelPosition: Vector2): void => {
    const last = this.traceModelPoints.at(-1);
    if (last && last.distance(modelPosition) < MazeGameConstants.TRACE_MIN_SEGMENT_MODEL) {
      return;
    }
    this.traceModelPoints.push(modelPosition.copy());
    this.drawTracePoint(this.traceModelPoints.length - 1);
  };

  /** Extend the drawn trace to the stored point at `index`, starting a new path every TRACE_POINTS_PER_PATH points. */
  private readonly drawTracePoint = (index: number): void => {
    const from = this.traceModelPoints[index - 1];
    const to = this.traceModelPoints[index];
    if (!(from && to)) {
      return;
    }
    const transform = this.levelLayoutRefs.modelViewTransform;
    const toView = transform.modelToViewPosition(to);
    if (this.currentTraceShape === null || (index - 1) % MazeGameConstants.TRACE_POINTS_PER_PATH === 0) {
      const fromView = transform.modelToViewPosition(from);
      this.currentTraceShape = new Shape().moveTo(fromView.x, fromView.y).lineTo(toView.x, toView.y);
      this.traceLayer.addChild(
        new Path(this.currentTraceShape, {
          stroke: MazeGameColors.particleTraceColorProperty,
          lineWidth: MazeGameLayoutConstants.ARENA_TRACE_LINE_WIDTH,
          lineJoin: "round",
        }),
      );
    } else {
      // Shape's invalidationEmitter notifies the Path.
      this.currentTraceShape.lineTo(toView.x, toView.y);
    }
  };

  /**
   * Rebuild the trace from scratch using the stored model points.
   * Called from setLayout() when the view transform changes so all points
   * are re-projected. During normal play, appendTracePoint extends the path
   * incrementally (O(1) per point).
   */
  private readonly updateTraceShape = (): void => {
    const points = this.traceModelPoints;
    this.clearTrace();
    this.traceModelPoints = points;
    for (let i = 1; i < points.length; i++) {
      this.drawTracePoint(i);
    }
  };

  private readonly syncTracePreference = (enabled: boolean, oldEnabled: boolean | null): void => {
    this.traceLayer.visible = enabled;
    if (!enabled) {
      this.clearTrace();
      return;
    }
    if (oldEnabled === false) {
      this.clearTrace();
      this.appendTracePoint(this.modelRef.particle.position);
    }
  };

  private readonly recordTracePosition = (position: Vector2): void => {
    if (this.particleTraceEnabledProperty.value && !this.modelRef.wonProperty.value) {
      this.appendTracePoint(position);
    }
  };

  private readonly restartTrace = (): void => {
    this.clearTrace();
    this.recordTracePosition(this.modelRef.particle.position);
  };

  // Stored so rebuildLevel can access layout nodes created in the constructor.
  private readonly levelLayoutRefs: {
    wallsLayer: Node;
    startTile: Rectangle;
    finishShadow: Rectangle;
    finishTile: Rectangle;
    finishSheen: Rectangle;
    finishOverlay: Node;
    modelViewTransform: ModelViewTransform2;
  };

  public constructor(
    model: MazeGameModel,
    modelViewTransform: ModelViewTransform2,
    viewBounds: Bounds2,
    particleTraceEnabledProperty: BooleanProperty,
  ) {
    super({ interactiveHighlightEnabled: false });
    this.particleTraceEnabledProperty = particleTraceEnabledProperty;
    this.modelRef = model;

    const stringManager = StringManager.getInstance();
    const a11yStrings = stringManager.getMazeGameA11yStrings();

    this.floorRect = new Rectangle(viewBounds, {
      fill: MazeGameColors.floorColorProperty,
    });
    this.addChild(this.floorRect);

    const wallsLayer = new Node();
    this.addChild(wallsLayer);

    // The arena edge counts as a wall on every level, including those with no wall tiles along it.
    this.arenaBorder = new Rectangle(0, 0, 0, 0, {
      stroke: MazeGameColors.wallColorProperty,
      lineWidth: MazeGameLayoutConstants.ARENA_BORDER_LINE_WIDTH,
      pickable: false,
    });
    this.addChild(this.arenaBorder);

    const startTile = new Rectangle(0, 0, 0, 0, {
      fill: MazeGameColors.startTileColorProperty,
    });
    this.addChild(startTile);

    const finishShadow = new Rectangle(0, 0, 0, 0, {
      fill: MazeGameColors.goalTileShadowColorProperty,
      cornerRadius: MazeGameLayoutConstants.ARENA_GOAL_CORNER_RADIUS,
      pickable: false,
    });
    this.addChild(finishShadow);

    const finishTile = new Rectangle(0, 0, 0, 0, {
      fill: MazeGameColors.finishColorProperty,
      cornerRadius: MazeGameLayoutConstants.ARENA_GOAL_CORNER_RADIUS,
    });
    this.addChild(finishTile);

    this.finishSheen = new Rectangle(0, 0, 0, 0, {
      fill: TRANSPARENT_COLOR,
      cornerRadius: MazeGameLayoutConstants.ARENA_GOAL_CORNER_RADIUS,
      pickable: false,
    });
    this.addChild(this.finishSheen);

    this.finishOverlay = new Node({ pickable: false });
    this.addChild(this.finishOverlay);

    this.levelLayoutRefs = {
      wallsLayer,
      startTile,
      finishShadow,
      finishTile,
      finishSheen: this.finishSheen,
      finishOverlay: this.finishOverlay,
      modelViewTransform,
    };

    const finishFillProperty = new DerivedProperty(
      [
        model.collisionsProperty,
        model.wonProperty,
        MazeGameColors.finishColorProperty,
        MazeGameColors.finishClosedColorProperty,
        MazeGameColors.finishWonColorProperty,
      ],
      (collisions: number, won: boolean, normal: Color, closed: Color, victory: Color): Color => {
        if (won) {
          return victory;
        }
        if (collisions > 0) {
          return closed;
        }
        return normal;
      },
    );
    finishTile.fill = finishFillProperty;
    this.derivedProperties.push(finishFillProperty);

    this.winRing = new Circle(0, {
      stroke: MazeGameColors.finishWonColorProperty,
      lineWidth: MazeGameConstants.WIN_PULSE_STROKE,
      visible: false,
    });
    this.addChild(this.winRing);

    this.goalText = new Text(stringManager.getHudStrings().wonStringProperty, {
      font: new PhetFont({
        size: MazeGameLayoutConstants.ARENA_GOAL_FONT_SIZE,
        weight: MazeGameLayoutConstants.FONT_WEIGHT_BOLD,
      }),
      fill: MazeGameColors.goalTextColorProperty,
      stroke: MazeGameColors.wallShadowColorProperty,
      lineWidth: MazeGameLayoutConstants.ARENA_WALL_LINE_WIDTH,
      visible: false,
      accessibleParagraph: a11yStrings.levelCompleteStringProperty,
    });
    this.addChild(this.goalText);

    const winCelebrationVisibleProperty = new DerivedProperty([model.wonProperty], (won): boolean => won);
    this.derivedProperties.push(winCelebrationVisibleProperty);
    this.winRing.visibleProperty = winCelebrationVisibleProperty;
    this.goalText.visibleProperty = winCelebrationVisibleProperty;

    this.traceLayer = new Node({ visible: false, pickable: false });
    this.addChild(this.traceLayer);

    this.particleVisual = createParticleVisual(1);
    this.particleVisual.root.accessibleNameBehavior = Voicing.BASIC_ACCESSIBLE_NAME_BEHAVIOR;
    this.particleVisual.root.accessibleName = a11yStrings.particleStringProperty;
    this.particleVisual.root.focusable = true;
    this.particleVisual.root.tagName = "div";

    this.particleControlHelpTextProperty = createModeDependentHelpTextProperty(
      model.controlModeProperty,
      a11yStrings.particleHelpPositionStringProperty,
      a11yStrings.particleHelpVelocityStringProperty,
      a11yStrings.particleHelpAccelerationStringProperty,
    );
    this.derivedProperties.push(this.particleControlHelpTextProperty);
    this.particleVisual.root.accessibleHelpText = this.particleControlHelpTextProperty;
    this.particleVisual.root.voicingHintResponse = this.particleControlHelpTextProperty;

    this.particleHelpCallout = new Panel(
      new Text(this.particleControlHelpTextProperty, {
        font: new PhetFont(MazeGameLayoutConstants.ARENA_PARTICLE_HELP_FONT_SIZE),
        fill: MazeGameColors.foregroundColorProperty,
        maxWidth: MazeGameConstants.PARTICLE_HELP_CALLOUT_MAX_WIDTH,
      }),
      {
        fill: MazeGameColors.panelFillProperty,
        stroke: MazeGameColors.panelStrokeProperty,
        cornerRadius: MazeGameLayoutConstants.ARENA_PARTICLE_HELP_CORNER_RADIUS,
        xMargin: MazeGameLayoutConstants.ARENA_PARTICLE_HELP_X_MARGIN,
        yMargin: MazeGameLayoutConstants.ARENA_PARTICLE_HELP_Y_MARGIN,
        visible: false,
        pickable: false,
      },
    );

    this.particleHelpFadeAnimation = new Animation({
      duration: MazeGameConstants.PARTICLE_HELP_FADE_DURATION,
      easing: Easing.LINEAR,
      setValue: (opacity: number): void => {
        this.particleHelpCallout.opacity = opacity;
      },
      from: 1,
      to: 0,
    });
    this.particleHelpFadeAnimation.finishEmitter.addListener((): void => {
      this.particleHelpCallout.visible = false;
      this.particleHelpCallout.opacity = 1;
    });

    this.addChild(this.particleVisual.root);

    this.particleTraceEnabledProperty.link(this.syncTracePreference, { disposer: this });
    model.particle.positionProperty.link(this.syncParticlePosition, { disposer: this });
    model.particle.positionProperty.link(this.recordTracePosition, { disposer: this });
    model.gameGenerationProperty.lazyLink(this.restartTrace, { disposer: this });
    model.gameGenerationProperty.lazyLink(this.hideParticleHelpCallout, { disposer: this });

    const particleInteractiveProperty = new DerivedProperty([model.wonProperty], (won): boolean => !won);
    this.derivedProperties.push(particleInteractiveProperty);
    this.particleVisual.root.pickableProperty = particleInteractiveProperty;

    this.particlePressListener = new FireListener({
      tandem: Tandem.OPT_OUT,
      fireOnDown: true,
      fire: (): void => {
        this.announceParticleControlHelp();
      },
    });
    this.particleVisual.root.addInputListener(this.particlePressListener);

    const winPulseMinScale = MazeGameLayoutConstants.ARENA_WIN_PULSE_MIN_SCALE;
    const winPulseMaxScale = MazeGameLayoutConstants.ARENA_WIN_PULSE_MAX_SCALE;
    this.winPulseAnimation = new Animation({
      duration: MazeGameConstants.WIN_PULSE_DURATION,
      easing: Easing.LINEAR,
      setValue: (progress: number): void => {
        const scale = winPulseMinScale + (winPulseMaxScale - winPulseMinScale) * progress;
        this.winRing.setScaleMagnitude(scale);
        this.winRing.opacity = 1 - progress;
        this.winRing.center = this.finishCenter;
      },
      from: 0,
      to: 1,
    });
    this.winPulseAnimation.finishEmitter.addListener((): void => {
      if (!model.wonProperty.value) {
        return;
      }
      this.winRing.setScaleMagnitude(winPulseMinScale);
      this.winRing.opacity = 1;
      this.winRing.center = this.finishCenter;
      this.winPulseAnimation.start();
    });

    model.wonProperty.link(
      (won): void => {
        if (won) {
          this.hideParticleHelpCallout();
          this.winRing.setScaleMagnitude(winPulseMinScale);
          this.winRing.opacity = 1;
          this.winRing.center = this.finishCenter;
          this.winPulseAnimation.start();
        } else {
          this.winPulseAnimation.stop();
          this.winRing.setScaleMagnitude(winPulseMinScale);
          this.winRing.opacity = 1;
        }
      },
      { disposer: this },
    );

    this.velocityArrow = new ArrowNode(0, 0, 1, 0, {
      headWidth: MazeGameLayoutConstants.ARENA_ARROW_HEAD_WIDTH,
      headHeight: MazeGameLayoutConstants.ARENA_ARROW_HEAD_HEIGHT,
      tailWidth: MazeGameLayoutConstants.ARENA_ARROW_TAIL_WIDTH,
      fill: MazeGameColors.velocityVectorProperty,
      stroke: null,
      visible: false,
    });
    this.addChild(this.velocityArrow);

    this.accelerationArrow = new ArrowNode(0, 0, 1, 0, {
      headWidth: MazeGameLayoutConstants.ARENA_ARROW_HEAD_WIDTH,
      headHeight: MazeGameLayoutConstants.ARENA_ARROW_HEAD_HEIGHT,
      tailWidth: MazeGameLayoutConstants.ARENA_ARROW_TAIL_WIDTH,
      fill: MazeGameColors.accelerationVectorProperty,
      stroke: null,
      visible: false,
    });
    this.addChild(this.accelerationArrow);
    this.addChild(this.particleHelpCallout);

    this.vectorMultilink = Multilink.multilink(
      [
        model.particle.positionProperty,
        model.particle.velocityProperty,
        model.particle.accelerationProperty,
        model.controlModeProperty,
        model.wonProperty,
      ],
      (position: Vector2, velocity: Vector2, acceleration: Vector2, mode: ControlMode, won: boolean): void => {
        const transform = this.levelLayoutRefs.modelViewTransform;
        const vp = transform.modelToViewPosition(position);

        const showVelocity = !won && (mode === ControlMode.VELOCITY || mode === ControlMode.ACCELERATION);
        const velMag = velocity.magnitude;
        this.velocityArrow.visible = showVelocity && velMag > MazeGameLayoutConstants.ARENA_ARROW_MIN_MAGNITUDE;
        if (this.velocityArrow.visible) {
          this.velocityArrow.setTailAndTip(
            vp.x,
            vp.y,
            vp.x + velocity.x * this.velocityArrowScale,
            vp.y + velocity.y * this.velocityArrowScale,
          );
        }

        const showAcceleration = !won && mode === ControlMode.ACCELERATION;
        const accMag = acceleration.magnitude;
        this.accelerationArrow.visible = showAcceleration && accMag > MazeGameLayoutConstants.ARENA_ARROW_MIN_MAGNITUDE;
        if (this.accelerationArrow.visible) {
          this.accelerationArrow.setTailAndTip(
            vp.x,
            vp.y,
            vp.x + acceleration.x * this.accelerationArrowScale,
            vp.y + acceleration.y * this.accelerationArrowScale,
          );
        }
      },
    );

    this.wallColorMultilink = Multilink.multilink(
      [MazeGameColors.wallColorProperty, MazeGameColors.wallShadowColorProperty],
      (): void => {
        this.rebuildLevel(model.levelProperty.value);
      },
    );
    this.setLayout(modelViewTransform, viewBounds);
    model.levelProperty.link(this.rebuildLevel, { disposer: this });
  }

  /**
   * Recompute model-to-view mapping and arena chrome when the screen visible bounds change.
   */
  public setLayout(modelViewTransform: ModelViewTransform2, viewBounds: Bounds2): void {
    this.levelLayoutRefs.modelViewTransform = modelViewTransform;
    this.floorRect.rectBounds = viewBounds;
    this.arenaBorder.rectBounds = viewBounds.dilated(MazeGameLayoutConstants.ARENA_BORDER_LINE_WIDTH / 2);

    this.tileSizeView = modelViewTransform.modelToViewDeltaX(MazeGameConstants.TILE_SIZE);
    this.velocityArrowScale =
      (this.tileSizeView * MazeGameLayoutConstants.ARENA_ARROW_TILE_LENGTHS) / MazeGameConstants.VELOCITY_SCALE;
    this.accelerationArrowScale =
      (this.tileSizeView * MazeGameLayoutConstants.ARENA_ARROW_TILE_LENGTHS) / MazeGameConstants.ACCELERATION_SCALE;

    this.updateParticlePointerTarget();
    this.rebuildLevel(this.modelRef.levelProperty.value);
    this.updateTraceShape();
  }

  public override dispose(): void {
    for (const derivedProperty of this.derivedProperties) {
      derivedProperty.dispose();
    }
    this.vectorMultilink.dispose();
    this.wallColorMultilink.dispose();
    this.particleVisual.root.removeInputListener(this.particlePressListener);
    this.particlePressListener.dispose();
    this.hideParticleHelpCallout();
    this.particleHelpCallout.dispose();
    this.particleHelpFadeAnimation.dispose();
    this.winPulseAnimation.dispose();
    // These children link to sim-lifetime string and accessible-name Properties, and
    // Node.dispose() does not dispose children.
    this.clearTrace();
    this.goalText.dispose();
    this.particleVisual.root.dispose();
    super.dispose();
  }

  /**
   * Advance the collision-flicker animation.
   * Called from MazeGameScreenView.step(dt) every animation frame.
   */
  public step(dt: number): void {
    if (this.modelRef.particle.collidingProperty.value) {
      this.flickerTime += dt;
      const period = MazeGameConstants.FLICKER_PERIOD_SECONDS;
      const flickerOn = Math.floor(this.flickerTime / period) % 2 === 0;
      this.particleVisual.root.opacity = flickerOn ? MazeGameConstants.PARTICLE_COLLIDING_OPACITY : 1;
    } else {
      this.flickerTime = 0;
      this.particleVisual.root.opacity = 1;
    }
  }
}
